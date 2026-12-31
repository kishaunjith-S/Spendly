// History filters (the mockup): changes stay a draft until "Show N results", and Close leaves
// without applying them. The button counts what the draft would find.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAccounts } from '../src/api/accounts';
import { useCategories } from '../src/api/categories';
import { useTransactionCount } from '../src/api/transactions';
import { AppText } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Choices } from '../src/components/Choices';
import { DateField } from '../src/components/DateField';
import { Icon } from '../src/components/Icon';
import { Screen } from '../src/components/Screen';
import { Sheet } from '../src/components/Sheet';
import { TextButton } from '../src/components/TextButton';
import { TextField } from '../src/components/TextField';
import { AMOUNT_ERROR, readAmount } from '../src/money/amountInput';
import { deviceTimeZone, todayIn } from '../src/money/dates';
import { filterParams, NO_FILTERS, SORTS, useHistoryFilters } from '../src/transactions/filters';
import { PickerField } from '../src/transactions/PickerField';
import { useTheme } from '../src/theme/useTheme';

const DATES = [{ id: 'all', label: 'All dates' }, { id: 'thisMonth', label: 'This month' },
  { id: 'lastMonth', label: 'Last month' }, { id: 'custom', label: 'Choose dates' }];
const TYPES = [{ id: 'all', label: 'All' }, { id: 'expenses', label: 'Expenses' }, { id: 'income', label: 'Income' },
  { id: 'transfers', label: 'Transfers' }];
const ALL_ACCOUNTS = 'all';

/** A box that opens a list where several can be ticked, such as Category. */
function ManyPickerField({ label, options, values, onChange }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const chosen = options.filter((o) => values.includes(o.value)).map((o) => o.label);
  const text = chosen.length ? chosen.join(', ') : 'All categories';
  const toggle = (value) => onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  return (
    <View style={{ gap: theme.space.xs }}>
      <AppText variant="small">{label}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${text}`} onPress={() => setOpen(true)}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: theme.space.sm,
          paddingHorizontal: theme.space.lg, borderRadius: theme.radius.md, backgroundColor: theme.colors.bg,
          borderWidth: 1, borderColor: theme.colors.control }}>
        <AppText numberOfLines={1} style={{ flex: 1 }}>{text}</AppText>
        <Icon name="down" color={theme.colors.textMuted} size={18} />
      </Pressable>
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ maxHeight: 420 }}>
          {options.map((option) => {
            const ticked = values.includes(option.value);
            return (
              <Pressable key={option.value} accessibilityRole="checkbox" accessibilityState={{ checked: ticked }}
                accessibilityLabel={option.label} onPress={() => toggle(option.value)}
                style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <AppText variant={ticked ? 'strong' : 'body'}>{option.label}</AppText>
                {ticked ? <Icon name="check" color={theme.colors.text} size={20} /> : null}
              </Pressable>
            );
          })}
        </View>
        <Button label="Done" onPress={() => setOpen(false)} />
      </Sheet>
    </View>
  );
}

const DATE_ORDER = 'Choose a date on or after From.';

function resultsLabel(count) {
  if (count === undefined) return 'Show results';
  if (count === 0) return 'No results';
  return count === 1 ? 'Show 1 result' : `Show ${count} results`;
}

export default function HistoryFilters() {
  const theme = useTheme();
  const [filters, setFilters] = useHistoryFilters();
  const [draft, setDraft] = useState(filters);
  const categories = useCategories({ includeArchived: true });
  const accounts = useAccounts({ includeArchived: true });
  const today = todayIn(deviceTimeZone());
  const params = useMemo(() => filterParams(draft, today), [draft, today]);
  const count = useTransactionCount(params);
  const set = (change) => setDraft((d) => ({ ...d, ...change }));

  const amountError = (typed) => (typed && (readAmount(typed).error || readAmount(typed).amount?.startsWith('-'))
    ? AMOUNT_ERROR : undefined);
  const categoryOptions = (categories.data ?? []).filter((c) => !c.archived || draft.categoryIds.includes(c.id))
    .filter((c) => (draft.type === 'income' ? c.kind === 'income' : draft.type === 'expenses' ? c.kind === 'expense' : true))
    .map((c) => ({ value: c.id, label: draft.type === 'all' ? `${c.name} (${c.kind === 'income' ? 'income' : 'expense'})` : c.name }));
  const accountOptions = [{ value: ALL_ACCOUNTS, label: 'All accounts' },
    ...(accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name }))];

  // Categories of the other kind would filter out everything while hidden from the list.
  const keepCategories = (type) => {
    if (type === 'transfers') return [];
    const kind = { expenses: 'expense', income: 'income' }[type];
    const byId = new Map((categories.data ?? []).map((c) => [c.id, c]));
    return kind ? draft.categoryIds.filter((id) => byId.get(id)?.kind === kind) : draft.categoryIds;
  };
  const wrongOrder = draft.dates === 'custom' && draft.from && draft.to && draft.from > draft.to;

  const apply = () => {
    setFilters(draft);
    router.back();
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <TextButton label="Clear" onPress={() => setDraft({ ...NO_FILTERS, search: draft.search })} />
        <AppText variant="strong" accessibilityRole="header">Filters</AppText>
        <TextButton label="Close" onPress={() => router.back()} />
      </View>
      <Choices label="Date" options={DATES} value={draft.dates}
        onChange={(dates) => set(dates === 'custom'
          ? { dates, from: draft.from ?? today, to: draft.to ?? today } : { dates })} />
      {draft.dates === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <View style={{ flex: 1 }}>
            <DateField label="From" value={draft.from ?? today} latest={today} onChange={(from) => set({ from })} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label="To" value={draft.to ?? today} latest={today} onChange={(to) => set({ to })}
              error={wrongOrder ? DATE_ORDER : undefined} />
          </View>
        </View>
      ) : null}
      <Choices label="Type" options={TYPES} value={draft.type}
        onChange={(type) => set({ type, categoryIds: keepCategories(type) })} />
      {draft.type === 'transfers' ? null : (
        <ManyPickerField label="Category" options={categoryOptions} values={draft.categoryIds}
          onChange={(categoryIds) => set({ categoryIds })} />
      )}
      <View style={{ flexDirection: 'row' }}>
        <PickerField label="Account" options={accountOptions} value={draft.accountId ?? ALL_ACCOUNTS}
          onChange={(id) => set({ accountId: id === ALL_ACCOUNTS ? null : id })} />
      </View>
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label="Amount from" placeholder="₹0" keyboardType="decimal-pad" value={draft.amountFrom}
            error={amountError(draft.amountFrom)} onChangeText={(amountFrom) => set({ amountFrom })} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Amount to" placeholder="Any" keyboardType="decimal-pad" value={draft.amountTo}
            error={amountError(draft.amountTo)} onChangeText={(amountTo) => set({ amountTo })} />
        </View>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <PickerField label="Sort by" options={SORTS} value={draft.sort} onChange={(sort) => set({ sort })} />
      </View>
      <Bottom>
        <Button label={resultsLabel(count.data)} onPress={apply} disabled={count.data === 0 || wrongOrder} />
      </Bottom>
    </Screen>
  );
}
