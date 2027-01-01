// Set a budget (manage.html "Set a budget"): a monthly limit from a month onwards, with last month's
// spending as a guide. category is a category's ID, or 'overall' for the monthly budget.
import { formatRupees } from '@spendly/design';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { BUDGETS_KEY, budgetFor, budgetsApi, useBudgets } from '../src/api/budgets';
import { useCategories } from '../src/api/categories';
import { isOffline, toApiError } from '../src/api/errors';
import { useSummary } from '../src/api/transactions';
import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextField } from '../src/components/TextField';
import { amountForField, readAmount } from '../src/money/amountInput';
import { deviceTimeZone, todayIn } from '../src/money/dates';
import { monthLabel, monthOf, shiftMonth } from '../src/money/months';
import { goBack } from '../src/navigation';
import { PickerField } from '../src/transactions/PickerField';

const OFFLINE = 'You’re offline. Budgets need a connection.';
const NEED_AMOUNT = 'Enter an amount above zero.';

/** The guide: what was spent last month, on this category or in total. */
function guide(summary, category, month) {
  if (!summary) return null;
  const spent = category ? summary.categories.find((c) => c.categoryId === category.id)?.spending ?? '0.00'
    : summary.spending;
  const where = category ? `on ${category.name.toLowerCase()}` : 'in total';
  return spent === '0.00' ? `Nothing spent ${where} in ${monthLabel(month)}.`
    : `You spent ${formatRupees(spent)} ${where} in ${monthLabel(month)}.`;
}

export default function SetBudget() {
  const params = useLocalSearchParams();
  const queryClient = useQueryClient();
  const thisMonth = monthOf(todayIn(deviceTimeZone()));
  const lastMonth = shiftMonth(thisMonth, -1);
  const categoryId = params.category && params.category !== 'overall' ? params.category : null;
  const [startMonth, setStartMonth] = useState(params.month && params.month >= thisMonth ? params.month : thisMonth);
  const categories = useCategories({ includeArchived: true });
  const category = categoryId ? (categories.data ?? []).find((c) => c.id === categoryId) ?? null : null;
  const budgets = useBudgets(startMonth);
  const current = budgetFor(budgets.data, categoryId);
  const last = useSummary(lastMonth);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  // The limit box starts with the budget in force, once it has loaded.
  const loadedAmount = current?.amount ?? null;
  useEffect(() => { if (loadedAmount) setAmount(amountForField(loadedAmount)); }, [loadedAmount]);

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => shiftMonth(thisMonth, i))
    .map((m) => ({ value: m, label: monthLabel(m) })), [thisMonth]);

  async function send(value) {
    setNotice(null);
    setBusy(true);
    try {
      await budgetsApi.set({ categoryId, amount: value, startMonth });
      await queryClient.invalidateQueries({ queryKey: BUDGETS_KEY });
      goBack('/budgets');
    } catch (failure) {
      const apiError = toApiError(failure);
      setError(apiError.fieldErrors?.amount ?? null);
      setNotice(isOffline(failure) ? OFFLINE : apiError.fieldErrors?.amount ? null : apiError.title);
    } finally {
      setBusy(false);
    }
  }

  const save = () => {
    const { amount: value } = readAmount(amount);
    if (!value || value === '0.00' || value.startsWith('-')) return setError(NEED_AMOUNT);
    setError(null);
    return send(value);
  };

  const title = categoryId ? `${category?.name ?? 'Category'} budget` : 'Monthly budget';
  const hint = guide(last.data, category, lastMonth);
  return (
    <Screen back backTo="/budgets">
      <Heading>{title}</Heading>
      {hint ? <AppText color="textMuted">{hint}</AppText> : null}
      {notice ? <Notice tone="alert" title={notice} /> : null}
      <TextField label="Monthly limit" value={amount} keyboardType="decimal-pad" error={error}
        onChangeText={(text) => { setAmount(text); setError(null); }} />
      <PickerField label="Starting from" options={months} value={startMonth} onChange={setStartMonth} />
      <Notice title="This carries on each month until you change it. Earlier months keep their own budgets." />
      <Bottom>
        <Button label="Save budget" busy={busy} onPress={() => { save(); }} />
        {current ? <Button tone="quiet" label="Remove budget" disabled={busy} onPress={() => { send(null); }} /> : null}
      </Bottom>
    </Screen>
  );
}
