// Budgets (tide-screens budgets, states.html "No budgets"): what's left of the monthly budget and
// about how much a day, then each category budget against its spending. Waiting entries already
// count. Past months show their own budgets.
import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { budgetFor, useBudgets } from '../../src/api/budgets';
import { useCategories } from '../../src/api/categories';
import { useSummary } from '../../src/api/transactions';
import { budgetState } from '../../src/budgets/math';
import { AppText, Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { EmptyState } from '../../src/components/EmptyState';
import { MonthPicker } from '../../src/components/MonthPicker';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { TextButton } from '../../src/components/TextButton';
import { deviceTimeZone, formatDate, todayIn } from '../../src/money/dates';
import { monthLabel, monthOf } from '../../src/money/months';
import { usePending } from '../../src/offline/useOffline';
import { withPendingSummary } from '../../src/offline/view';
import { useTheme } from '../../src/theme/useTheme';

/** A bar filled to the share used (display only); full, in the alert colour, when over. */
export function UsedBar({ amount, spent }) {
  const theme = useTheme();
  const share = Math.min(Number(spent) / Number(amount), 1);
  const over = Number(spent) > Number(amount);
  return (
    <View style={{ height: 10, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surface }}>
      <View style={{ width: `${share * 100}%`, height: 10, borderRadius: theme.radius.pill,
        backgroundColor: over ? theme.colors.alert : theme.colors.chart }} />
    </View>
  );
}

export default function Budgets() {
  const theme = useTheme();
  const today = todayIn(deviceTimeZone());
  const thisMonth = monthOf(today);
  const [picked, setPicked] = useState(null);
  const month = picked ?? thisMonth;
  const budgets = useBudgets(month);
  const summaryQuery = useSummary(month);
  const pending = usePending();
  const summary = useMemo(() => withPendingSummary(summaryQuery.data, pending, month), [summaryQuery.data, pending, month]);
  const categories = useCategories({ includeArchived: true });
  const categoryById = useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c])), [categories.data]);

  const overall = budgetFor(budgets.data, null);
  const categoryBudgets = Array.isArray(budgets.data?.categories) ? budgets.data.categories : [];
  const spentOn = (id) => summary?.categories.find((c) => c.categoryId === id)?.spending ?? '0.00';
  const spent = summary?.spending ?? '0.00';
  const onThisMonth = month === thisMonth;
  const setUrl = (category) => `/budget?category=${category ?? 'overall'}&month=${month}`;

  const picker = (
    <MonthPicker month={month} thisMonth={thisMonth} firstMonth={summary?.firstMonth ?? null}
      onChange={(next) => setPicked(next === thisMonth ? null : next)} />
  );

  if (!budgets.data) {
    return (
      <Screen edges={['top']}>
        <Heading>Budgets</Heading>
        <AppText color="textMuted">{budgets.error ? 'Can’t load your budgets right now.' : 'Loading your budgets…'}</AppText>
      </Screen>
    );
  }

  if (!overall && !categoryBudgets.length && onThisMonth) {
    return (
      <Screen edges={['top']}>
        <Heading>Budgets</Heading>
        <EmptyState icon="budgets" title="Decide what’s enough" text="Set a monthly limit and Spendly will show what’s left each day.">
          <View style={{ alignSelf: 'stretch' }}>
            <Button label="Set a budget" onPress={() => router.push(setUrl(null))} />
          </View>
        </EmptyState>
      </Screen>
    );
  }

  const state = overall ? budgetState(overall.amount, spent, onThisMonth ? today : null, month) : null;
  return (
    <Screen edges={['top']}>
      <Heading>{`${monthLabel(month).split(' ')[0]} budget`}</Heading>
      {picker}
      {overall ? (
        <Pressable accessibilityRole="button" onPress={() => router.push(setUrl(null))}
          accessibilityLabel={`${state.over ? `${formatRupees(state.over)} over` : `${formatRupees(state.left)} left`} of ${formatRupees(overall.amount)}. Change the budget.`}
          style={{ gap: theme.space.sm }}>
          <View>
            <AppText variant="figure" style={{ fontSize: 40, lineHeight: 48, letterSpacing: -1.2 }}
              color={state.over ? 'alert' : 'text'}>
              {state.over ? `${formatRupees(state.over)} over` : formatRupees(state.left)}
            </AppText>
            <AppText color="textMuted">{state.over ? `of ${formatRupees(overall.amount)}` : `left of ${formatRupees(overall.amount)}`}</AppText>
          </View>
          <UsedBar amount={overall.amount} spent={spent} />
          {state.perDay ? (
            <AppText>{`You can spend about ${formatRupees(state.perDay)} a day until ${formatDate(state.until)}.`}</AppText>
          ) : null}
        </Pressable>
      ) : (
        <Notice title="No monthly budget for this month.">
          <TextButton align="start" label="Set a monthly budget" onPress={() => router.push(setUrl(null))} />
        </Notice>
      )}

      <View style={{ gap: theme.space.md }}>
        <AppText variant="strong" accessibilityRole="header">Categories</AppText>
        {categoryBudgets.map((b) => {
          const name = categoryById.get(b.categoryId)?.name ?? 'Category';
          const used = spentOn(b.categoryId);
          return (
            <Pressable key={b.categoryId} accessibilityRole="button" onPress={() => router.push(setUrl(b.categoryId))}
              accessibilityLabel={`${name}, ${formatRupees(used)} of ${formatRupees(b.amount)}. Change the budget.`}
              style={{ gap: theme.space.xs, minHeight: 44 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="strong">{name}</AppText>
                <AppText color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
                  {`${formatRupees(used)} of ${formatRupees(b.amount)}`}
                </AppText>
              </View>
              <UsedBar amount={b.amount} spent={used} />
            </Pressable>
          );
        })}
        <TextButton align="start" label="Set a category budget" onPress={() => router.push('/budget-category')} />
      </View>
    </Screen>
  );
}
