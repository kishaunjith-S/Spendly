// One income, expense or transfer: change any of it, or delete it (the "Edit expense" mockup;
// a transfer uses the Move money form). An entry still waiting to upload is changed in the queue,
// so that works offline; one the server already has needs a connection.
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { useAccounts } from '../../src/api/accounts';
import { openOfKind, useCategories } from '../../src/api/categories';
import { isOffline, toApiError } from '../../src/api/errors';
import { afterMoneyChange, reopenedNote, transactionsApi, useTransaction } from '../../src/api/transactions';
import { AppText, Heading } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
import { Button } from '../../src/components/Button';
import { Choices } from '../../src/components/Choices';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { ConfirmSheet } from '../../src/components/Sheet';
import { TextField } from '../../src/components/TextField';
import { useToast } from '../../src/components/Toast';
import { amountForField, readAmount } from '../../src/money/amountInput';
import { deviceTimeZone, todayIn } from '../../src/money/dates';
import { useSession } from '../../src/auth/useSession';
import { offline, useQueue } from '../../src/offline/useOffline';
import { entryFromQueue } from '../../src/offline/view';
import { QuickDetails } from '../../src/transactions/QuickDetails';
import { SAME_ACCOUNT, TransferFields } from '../../src/transactions/TransferForm';

const KINDS = [{ id: 'expense', label: 'Expense' }, { id: 'income', label: 'Income' }];
const OFFLINE = 'You’re offline. Changes to saved entries need a connection.';
const CHANGED = 'This changed somewhere else. We’ve loaded the latest version.';
const BEFORE_START = 'This is from before your starting balance, so today’s balance won’t change.';
const NEED_AMOUNT = 'Enter an amount above zero.';

/** The form's values from a saved transaction. */
function formOf(t) {
  return {
    kind: t.type, amount: amountForField(t.amount), categoryId: t.categoryId, accountId: t.accountId,
    fromAccountId: t.fromAccountId, toAccountId: t.toAccountId,
    merchant: t.merchant ?? '', description: t.description ?? '', paymentMethod: t.paymentMethod, notes: t.notes ?? '',
    when: new Date(t.occurredAt), localDate: t.localDate, timeZone: t.timeZone, version: t.version,
  };
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/history');
}

export default function EditTransaction() {
  const { id } = useLocalSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { userId } = useSession();
  const rows = useQueue();
  const queued = rows ? entryFromQueue(rows, id) : null;
  // Asked of the server only once the queue says it has nothing waiting for this entry.
  const transaction = useTransaction(id, { enabled: rows !== null && !queued });
  // Archived too, so an entry in an archived category still shows it in the picker.
  const categories = useCategories({ includeArchived: true });
  const accounts = useAccounts({ includeArchived: true });
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Fill the form when the transaction arrives, and again after reloading a newer version.
  const loaded = queued ? { version: 0, ...queued.entry } : transaction.data;
  useEffect(() => {
    if (loaded) setForm(formOf(loaded));
  }, [loaded?.id, loaded?.version]); // eslint-disable-line react-hooks/exhaustive-deps

  // A transaction deleted elsewhere: nothing to edit.
  useEffect(() => {
    if (transaction.error && toApiError(transaction.error).code === 'transaction_deleted') {
      toast.show({ message: 'This was already deleted.' });
      goBack();
    }
  }, [transaction.error]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form) {
    return (
      <Screen back backTo="/history">
        {transaction.error ? (
          <Notice tone="alert" title={toApiError(transaction.error).title} />
        ) : <AppText color="textMuted">Loading…</AppText>}
      </Screen>
    );
  }

  const transfer = form.kind === 'transfer';
  const noun = transfer ? 'transfer' : form.kind;
  const account = accounts.data?.accounts.find((a) => a.id === form.accountId);
  const beforeStart = account && form.localDate < account.openingDate;

  const change = (next) => setForm((f) => {
    const { when, ...rest } = next;
    // A new time means the phone's own date and time zone now describe it.
    if (when.getTime() !== f.when.getTime()) {
      const zone = deviceTimeZone();
      return { ...f, ...rest, when, localDate: todayIn(zone, when), timeZone: zone };
    }
    return { ...f, ...rest };
  });

  const switchKind = (kind) => {
    if (kind === form.kind) return;
    setForm((f) => ({ ...f, kind, categoryId: openOfKind(categories.data, kind)[0]?.id ?? null }));
  };

  async function save() {
    const { amount } = readAmount(form.amount);
    if (!amount || amount === '0.00') return setErrors({ amount: NEED_AMOUNT });
    if (transfer && form.fromAccountId === form.toAccountId) return setErrors({ toAccountId: SAME_ACCOUNT });
    setErrors({});
    setNotice(null);
    const fields = {
      type: form.kind, amount,
      ...(transfer ? { fromAccountId: form.fromAccountId, toAccountId: form.toAccountId }
        : { categoryId: form.categoryId, accountId: form.accountId }),
      occurredAt: form.when.toISOString(), localDate: form.localDate, timeZone: form.timeZone,
      merchant: form.merchant.trim() || null, description: form.description.trim() || null,
      paymentMethod: form.paymentMethod, notes: form.notes.trim() || null,
    };
    if (queued) {
      await offline.change(userId, id, fields);
      toast.show({ message: 'Saved' });
      return goBack();
    }
    setBusy(true);
    try {
      const saved = await transactionsApi.update(id, { ...fields, version: form.version });
      await afterMoneyChange(queryClient);
      toast.show({ message: `Saved${reopenedNote(saved.reopenedAccounts) ? `.${reopenedNote(saved.reopenedAccounts)}` : ''}` });
      goBack();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'conflict') {
        setNotice(CHANGED);
        await transaction.refetch();
      } else if (apiError.code === 'transaction_deleted') {
        toast.show({ message: 'This was already deleted.' });
        await afterMoneyChange(queryClient);
        goBack();
      } else {
        setNotice(isOffline(error) ? OFFLINE : apiError.title);
        setErrors(apiError.fieldErrors ?? {});
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (queued) {
      setConfirming(false);
      await offline.undo(userId, id);
      toast.show({ message: 'Deleted' });
      return goBack();
    }
    setBusy(true);
    try {
      const result = await transactionsApi.remove(id);
      setConfirming(false);
      await afterMoneyChange(queryClient);
      const note = reopenedNote(result.reopenedAccounts);
      toast.show({ message: note ? `Deleted.${note}` : 'Deleted' });
      goBack();
    } catch (error) {
      setConfirming(false);
      setNotice(isOffline(error) ? OFFLINE : toApiError(error).title);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen back backTo="/history">
      <Heading>{`Edit ${noun}`}</Heading>
      {notice ? <Notice tone="alert" title={notice} /> : null}
      {transfer ? null : <Choices label="Type" options={KINDS} value={form.kind} onChange={switchKind} />}
      <TextField label="Amount" value={form.amount} keyboardType="decimal-pad" error={errors.amount}
        onChangeText={(amount) => setForm((f) => ({ ...f, amount }))} />
      {transfer ? (
        <TransferFields values={form} onChange={change} accounts={accounts.data?.accounts} errors={errors} saved={loaded} />
      ) : (
        <QuickDetails kind={form.kind} values={form} onChange={change} categories={categories.data}
          accounts={accounts.data?.accounts} errors={errors} />
      )}
      {beforeStart ? <Notice title={BEFORE_START} /> : null}
      <Bottom>
        <Button label="Save changes" onPress={() => { save(); }} busy={busy} />
        <Button tone="danger" label={`Delete ${noun}`} onPress={() => setConfirming(true)} disabled={busy} />
      </Bottom>
      <ConfirmSheet visible={confirming} title={`Delete this ${noun}?`} body={transfer ? 'Both balances go back to how they were.' : 'It comes off your balance and History.'}
        confirmLabel="Delete" busy={busy} onCancel={() => setConfirming(false)} onConfirm={() => { remove(); }} />
    </Screen>
  );
}
