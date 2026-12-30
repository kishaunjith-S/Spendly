// Quick add: type an amount, tap a category, saved (the quickAdd and "more detail" mockups).
// The phone's own number keyboard opens straight away, and the categories sit right under the
// amount so the keyboard never covers them.
import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, TextInput, View } from 'react-native';

import { useAccounts } from '../../src/api/accounts';
import { quickCategories, useCategories } from '../../src/api/categories';
import { isOffline, toApiError } from '../../src/api/errors';
import { afterMoneyChange, reopenedNote, transactionsApi } from '../../src/api/transactions';
import { useSession } from '../../src/auth/useSession';
import { AppText } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
import { Button } from '../../src/components/Button';
import { CategoryTile } from '../../src/components/CategoryTile';
import { Choices } from '../../src/components/Choices';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { PickerSheet } from '../../src/components/Sheet';
import { TextButton } from '../../src/components/TextButton';
import { useToast } from '../../src/components/Toast';
import { cleanTyped, readAmount, showTyped } from '../../src/money/amountInput';
import { deviceTimeZone, todayIn } from '../../src/money/dates';
import { newId } from '../../src/money/newId';
import { lastAccount } from '../../src/transactions/lastAccount';
import { accountOptions, categoryOptions, QuickDetails } from '../../src/transactions/QuickDetails';
import { dayName } from '../../src/transactions/WhenField';
import { useTheme } from '../../src/theme/useTheme';

const KINDS = [{ id: 'expense', label: 'Expense' }, { id: 'income', label: 'Income' }];
const OFFLINE = 'You’re offline. Try again when you’re connected.';
const NEED_AMOUNT = 'Type an amount first';

const emptyDetails = () => ({ categoryId: null, merchant: '', description: '', paymentMethod: null, notes: '' });

/** A chip under the amount that opens a picker, such as the account or the day. */
function Chip({ label, text, onPress }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${text}`} onPress={onPress}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: theme.space.lg, borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.surface }}>
      <AppText variant="small">{text}</AppText>
    </Pressable>
  );
}

export default function Add() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useSession();
  const categories = useCategories();
  const accounts = useAccounts();

  const [kind, setKind] = useState('expense');
  const [amount, setAmountState] = useState('');
  const [accountId, setAccountId] = useState(null);
  const [when, setWhen] = useState(() => new Date());
  const [more, setMore] = useState(false);
  const [details, setDetails] = useState(emptyDetails);
  const [problem, setProblem] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [picking, setPicking] = useState(null); // 'account' or 'category'
  const box = useRef(null);
  const setAmount = (next) => {
    const value = typeof next === 'function' ? next(typedNow.current) : next;
    typedNow.current = value;
    setAmountState(value);
  };
  const shake = useRef(new Animated.Value(0)).current;
  const saving = useRef(new Map()); // id -> the save's promise, so Undo can wait for it
  const undone = useRef(new Set()); // ids whose Undo was tapped
  // A save that got no answer (timed out or the connection dropped) may still have reached the
  // server. Trying the same thing again reuses its ID, so the server can only record it once.
  const unanswered = useRef(null); // { key, body }
  const typedNow = useRef(''); // the amount as typed, read without waiting for a render
  const lastTap = useRef(0);

  // The keyboard opens every time the Add tab is shown, not only the first time.
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => box.current?.focus(), 100);
      return () => clearTimeout(timer);
    }, []),
  );

  const open = accounts.data?.accounts.filter((a) => !a.archived) ?? [];
  const firstOpen = open[0]?.id;

  // The account used last on this phone, else Cash, else the first open account.
  useEffect(() => {
    if (accountId || !firstOpen || !user) return;
    let current = true;
    lastAccount.get(user.id).then((remembered) => {
      if (!current) return;
      const pick = open.find((a) => a.id === remembered) ?? open.find((a) => a.defaultCash) ?? open[0];
      setAccountId((chosen) => chosen ?? pick.id);
    });
    return () => { current = false; };
  }, [accountId, firstOpen, user]); // eslint-disable-line react-hooks/exhaustive-deps

  const tiles = quickCategories(categories.data, kind);
  const account = open.find((a) => a.id === accountId);

  const nudge = () => {
    setProblem(NEED_AMOUNT);
    Animated.sequence([10, -10, 6, 0].map((toValue) =>
      Animated.timing(shake, { toValue, duration: 60, useNativeDriver: true }))).start();
  };

  const couldntUndo = () => toast.show({ message: 'Couldn’t undo. Delete it from History.' });
  const noAnswer = (error) => ['timeout', 'network'].includes(toApiError(error).kind);

  async function undo(body) {
    const { id } = body;
    undone.current.add(id);
    try {
      await saving.current.get(id);
    } catch (error) {
      if (!noAnswer(error)) return; // the server refused it, so there is nothing to take back
      // It may have been saved anyway: send it again with the same ID (saved at most once), then delete.
      try {
        await transactionsApi.create(body);
      } catch {
        return couldntUndo();
      }
    }
    try {
      await transactionsApi.remove(id);
    } catch {
      return couldntUndo();
    }
    if (unanswered.current?.body.id === id) {
      unanswered.current = null;
      setAmount('');
      setProblem(null);
    }
    await afterMoneyChange(queryClient);
  }

  async function save(categoryId) {
    const typed = typedNow.current;
    // A second tap of a double tap finds the amount already cleared: ignore it quietly.
    if (typed === '' && Date.now() - lastTap.current < 1000) return;
    const { amount: value } = readAmount(typed);
    if (!value || value === '0.00') return nudge();
    if (!categoryId || !accountId) return;
    lastTap.current = Date.now();
    const zone = deviceTimeZone();
    const fields = {
      type: kind, amount: value, categoryId, accountId,
      merchant: details.merchant.trim() || null, description: details.description.trim() || null,
      paymentMethod: details.paymentMethod, notes: details.notes.trim() || null,
    };
    const key = JSON.stringify(fields);
    const body = unanswered.current?.key === key ? unanswered.current.body
      : { id: newId(), ...fields, occurredAt: when.toISOString(), localDate: todayIn(zone, when), timeZone: zone };
    unanswered.current = null;
    setProblem(null);
    setFieldErrors({});
    setAmount('');
    // Shown at once, so logging feels instant; Undo waits for the save if it hasn't finished.
    const promise = transactionsApi.create(body);
    saving.current.set(body.id, promise);
    const showSaved = (note = '') =>
      toast.show({ message: note ? `Saved.${note}` : 'Saved', actionLabel: 'Undo', onAction: () => undo(body) });
    showSaved();
    try {
      const saved = await promise;
      if (user) lastAccount.set(user.id, accountId);
      if (saved.reopenedAccounts?.length && !undone.current.has(body.id)) showSaved(reopenedNote(saved.reopenedAccounts));
      if (more) {
        setMore(false);
        setDetails(emptyDetails());
        setWhen(new Date());
      }
      await afterMoneyChange(queryClient);
    } catch (error) {
      if (undone.current.has(body.id)) return; // Undo deals with it
      toast.hide();
      if (noAnswer(error)) unanswered.current = { key, body };
      setAmount((current) => current || typed);
      const apiError = toApiError(error);
      setProblem(isOffline(error) ? OFFLINE : apiError.title);
      setFieldErrors(apiError.fieldErrors ?? {});
    }
  }

  const cancel = () => {
    setAmount('');
    setMore(false);
    setDetails(emptyDetails());
    setProblem(null);
    router.navigate('/');
  };

  const switchKind = (next) => {
    setKind(next);
    setDetails((d) => ({ ...d, categoryId: null }));
  };

  const openMore = () => {
    setDetails((d) => ({ ...d, categoryId: d.categoryId ?? tiles[0]?.id ?? null }));
    setMore(true);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.sm }}>
        <TextButton label="Cancel" onPress={cancel} />
        <Choices label="Type" hideLabel options={KINDS} value={kind} onChange={switchKind} />
        <TextButton label={more ? 'Less' : 'More'} spokenLabel={more ? 'Less detail' : 'More detail'}
          onPress={more ? () => setMore(false) : openMore} />
      </View>

      <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <TextInput
          ref={box}
          accessibilityLabel="Amount"
          value={showTyped(amount)}
          onChangeText={(text) => { setAmount(cleanTyped(text)); setProblem(null); }}
          keyboardType="decimal-pad"
          placeholder="₹0"
          placeholderTextColor={theme.colors.textMuted}
          selectionColor={theme.colors.text}
          style={[theme.text.entry, { color: theme.colors.text, textAlign: 'center', paddingVertical: theme.space.md, outlineWidth: 0 }]}
        />
      </Animated.View>
      {problem ? (
        <AppText color="alert" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{problem}</AppText>
      ) : null}

      {more ? (
        <>
          <QuickDetails kind={kind} values={{ ...details, accountId, when }} categories={categories.data}
            accounts={accounts.data?.accounts} errors={fieldErrors}
            onChange={(next) => {
              const { accountId: nextAccount, when: nextWhen, ...rest } = next;
              setAccountId(nextAccount);
              setWhen(nextWhen);
              setDetails(rest);
            }} />
          <Bottom>
            <Button label={kind === 'income' ? 'Save income' : 'Save expense'} onPress={() => { save(details.categoryId); }} />
          </Bottom>
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.space.sm }}>
            <Chip label="Account" text={account?.name ?? 'Choose'} onPress={() => setPicking('account')} />
            <Chip label="Date" text={dayName(when)} onPress={openMore} />
          </View>
          <AppText color="textMuted" style={{ textAlign: 'center' }}>Tap a category to save</AppText>
          {categories.error ? <Notice tone="alert" title={categories.error.title ?? 'Something went wrong'} /> : null}
          <View testID="quick-categories" style={{ gap: theme.space.sm }}>
            {[0, 4].map((start) => (
              <View key={start} style={{ flexDirection: 'row', gap: theme.space.sm }}>
                {[...tiles, { id: 'more', name: 'More', icon: 'more' }].slice(start, start + 4).map((c) => (
                  <CategoryTile key={c.id} name={c.name} icon={c.icon}
                    onPress={() => { if (c.id === 'more') setPicking('category'); else save(c.id); }} />
                ))}
              </View>
            ))}
          </View>
        </>
      )}

      <PickerSheet visible={picking === 'account'} title="Account" options={accountOptions(open)} selected={accountId}
        onClose={() => setPicking(null)} onPick={(id) => { setPicking(null); setAccountId(id); }} />
      <PickerSheet visible={picking === 'category'} title="Category" selected={null}
        options={categoryOptions(categories.data, kind)}
        onClose={() => setPicking(null)} onPick={(id) => { setPicking(null); save(id); }} />
    </Screen>
  );
}
