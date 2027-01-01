// Home (the mockups' home(), Phase 7 design): the total balance on navy, a month picker and what was
// spent in that month, then Where it went (the top categories as bars) and Recent. The balance is
// always today's; the month only changes the figures below it. Waiting entries are already counted,
// so Home agrees with History. The budget bar arrives with budgets in Phase 8.
import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccounts } from '../../src/api/accounts';
import { budgetFor, useBudgets } from '../../src/api/budgets';
import { budgetState, monthPassed } from '../../src/budgets/math';
import { useCategories } from '../../src/api/categories';
import { useRecent, useSummary } from '../../src/api/transactions';
import { useSession } from '../../src/auth/useSession';
import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { EmptyState } from '../../src/components/EmptyState';
import { Icon } from '../../src/components/Icon';
import { Notice } from '../../src/components/Notice';
import { MonthPicker } from '../../src/components/MonthPicker';
import { TextButton } from '../../src/components/TextButton';
import { deviceTimeZone, formatDate, todayIn } from '../../src/money/dates';
import { monthLabel, monthOf, monthRange } from '../../src/money/months';
import { SyncBanner } from '../../src/offline/SyncBanner';
import { useAccountsWithPending, usePending } from '../../src/offline/useOffline';
import { withPendingRecent, withPendingSummary } from '../../src/offline/view';
import { NO_FILTERS, useHistoryFilters } from '../../src/transactions/filters';
import { TransactionRow } from '../../src/transactions/TransactionRow';
import { useTheme } from '../../src/theme/useTheme';

const TOP = 5;

/** One category's bar, sized against the month's largest. */
function CategoryBar({ name, spending, largest, onPress }) {
  const theme = useTheme();
  const share = largest > 0 ? Math.max(Number(spending) / largest, 0.02) : 0; // display only, never money
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${formatRupees(spending)}. Opens History.`}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, minHeight: 44,
        opacity: pressed ? 0.6 : 1 })}>
      <AppText numberOfLines={1} style={{ width: 96 }}>{name}</AppText>
      <View style={{ flex: 1, height: 10, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surface }}>
        <View style={{ width: `${share * 100}%`, height: 10, borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.chart }} />
      </View>
      <AppText variant="strong" style={{ minWidth: 72, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
        {formatRupees(spending)}
      </AppText>
    </Pressable>
  );
}

/** The mockup's pace: Spent of the budget, a bar with a marker for the month so far, and what's left. */
function BudgetPace({ amount, spent, today, month }) {
  const theme = useTheme();
  const state = budgetState(amount, spent, today, month);
  const used = Math.min(Number(spent) / Number(amount), 1); // display only
  const passed = today ? monthPassed(today) : null;
  return (
    <View style={{ gap: theme.space.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <AppText variant="strong" color="onHero">{`Spent ${formatRupees(spent)}`}</AppText>
        <AppText color="onHeroMuted">{`of ${formatRupees(amount)}`}</AppText>
      </View>
      <View style={{ height: 10, borderRadius: theme.radius.pill, backgroundColor: theme.colors.heroQuiet }}>
        <View style={{ width: `${used * 100}%`, height: 10, borderRadius: theme.radius.pill,
          backgroundColor: state.over ? theme.colors.alert : theme.colors.action }} />
        {passed !== null ? (
          <View style={{ position: 'absolute', left: `${passed * 100}%`, top: -3, width: 2, height: 16,
            backgroundColor: theme.colors.onHero }} />
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText variant="small" color="onHeroMuted">
          {today ? `${formatDate(today).split(' ').slice(0, 2).join(' ')}, ${Math.round(passed * 100)}% of the month` : ''}
        </AppText>
        <AppText variant="strong" color="onHero">
          {state.over ? `${formatRupees(state.over)} over` : `${formatRupees(state.left)} left`}
        </AppText>
      </View>
    </View>
  );
}

export default function Home() {
  const theme = useTheme();
  const { user } = useSession();
  const today = todayIn(deviceTimeZone());
  const thisMonth = monthOf(today);
  const [picked, setPicked] = useState(null); // null: this month, even after midnight on the 1st
  const month = picked ?? thisMonth;
  const range = useMemo(() => monthRange(month), [month]);
  const [, setFilters] = useHistoryFilters();

  // Entries waiting to upload are already in every figure, so the screen agrees with History.
  const accounts = useAccountsWithPending();
  const allAccounts = useAccounts({ includeArchived: true });
  const categories = useCategories({ includeArchived: true }); // past months keep archived ones
  const pending = usePending();
  const summaryQuery = useSummary(month);
  const budgets = useBudgets(month);
  const overall = budgetFor(budgets.data, null);
  const recentQuery = useRecent(month, range);
  const summary = useMemo(() => withPendingSummary(summaryQuery.data, pending, month),
    [summaryQuery.data, pending, month]);
  const recent = useMemo(() => withPendingRecent(recentQuery.data, pending, month),
    [recentQuery.data, pending, month]);
  const categoryById = useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c])), [categories.data]);
  const accountById = useMemo(() => new Map((allAccounts.data?.accounts ?? []).map((a) => [a.id, a])),
    [allAccounts.data]);
  const [showAll, setShowAll] = useState(false);

  const onThisMonth = month === thisMonth;
  const spent = summary ? Number(summary.spending) > 0 : false; // display only
  const shownCategories = (summary?.categories ?? []).slice(0, showAll ? undefined : TOP);
  const largest = summary?.categories.length ? Number(summary.categories[0].spending) : 0;
  const choose = (next) => {
    setPicked(next === thisMonth ? null : next);
    setShowAll(false);
  };
  const openHistory = (categoryId) => {
    setFilters({ ...NO_FILTERS, dates: 'custom', from: range.from, to: range.to,
      ...(categoryId ? { categoryIds: [categoryId], type: 'expenses' } : {}) });
    router.navigate('/history');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.colors.hero }}>
      <ScrollView testID="page" style={{ backgroundColor: theme.colors.bg }} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: theme.colors.hero, paddingHorizontal: 20, paddingTop: theme.space.sm,
          paddingBottom: theme.space.lg, gap: theme.space.sm }}>
          {/* The mockup has no visible title; screen readers still hear which screen this is. */}
          <AppText accessibilityRole="header" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>Home</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/accounts')} style={{ flex: 1 }}
              accessibilityLabel={accounts.data ? `Total balance ${formatRupees(accounts.data.total)}. Opens your accounts.`
                : 'Your accounts'}>
              <AppText color="onHeroMuted">Total balance</AppText>
              {accounts.data ? (
                <AppText variant="figure" color="onHero" style={{ fontSize: 40, lineHeight: 48, letterSpacing: -1.2 }}>
                  {formatRupees(accounts.data.total)}
                </AppText>
              ) : (
                <AppText variant="strong" color="onHero">
                  {accounts.error ? 'Can’t load your balance right now.' : 'Loading…'}
                </AppText>
              )}
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.heroQuiet }}>
              <Icon name="person" color={theme.colors.onHero} />
            </Pressable>
          </View>
          <MonthPicker onHero month={month} thisMonth={thisMonth} firstMonth={summary?.firstMonth ?? null} onChange={choose} />
          {summary ? (
            overall ? (
              <BudgetPace amount={overall.amount} spent={summary.spending} today={onThisMonth ? today : null}
                month={month} />
            ) : spent ? (
              <AppText variant="strong" color="onHero">{`Spent ${formatRupees(summary.spending)}`}</AppText>
            ) : (
              <AppText color="onHeroMuted">
                {onThisMonth ? 'No spending recorded this month' : `No spending recorded in ${monthLabel(month)}`}
              </AppText>
            )
          ) : (
            <AppText color="onHeroMuted">
              {summaryQuery.error ? 'Can’t load this month right now.' : 'Loading…'}
            </AppText>
          )}
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: theme.space.lg, paddingBottom: theme.space.xl,
          gap: theme.space.lg }}>
          {user && !user.emailVerified ? (
            <Notice icon="mail" title="Confirm your email" detail={`We sent a 6-digit code to ${user.email}.`}>
              <TextButton align="start" label="Enter the code" onPress={() => router.push('/confirm-email')} />
            </Notice>
          ) : null}

          <SyncBanner pending={pending} />

          {budgets.data && !overall && onThisMonth ? (
            <Notice title="Set a monthly budget to see what’s left to spend.">
              <TextButton align="start" label="Set budget" onPress={() => router.push(`/budget?category=overall&month=${month}`)} />
            </Notice>
          ) : null}

          {shownCategories.length ? (
            <View>
              <AppText variant="strong" accessibilityRole="header" style={{ marginBottom: theme.space.xs }}>
                Where it went
              </AppText>
              {shownCategories.map((c) => (
                <CategoryBar key={c.categoryId ?? 'none'} name={categoryById.get(c.categoryId)?.name ?? 'Other'}
                  spending={c.spending} largest={largest} onPress={() => openHistory(c.categoryId)} />
              ))}
              {(summary?.categories.length ?? 0) > TOP ? (
                <TextButton align="start" label={showAll ? 'Show the top five' : 'See all categories'}
                  onPress={() => setShowAll((all) => !all)} />
              ) : null}
            </View>
          ) : null}

          {recent.length ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <AppText variant="strong" accessibilityRole="header">Recent</AppText>
                <TextButton label="See all" onPress={() => openHistory(null)} />
              </View>
              {recent.map((t) => (
                <TransactionRow key={t.id} transaction={t} category={categoryById.get(t.categoryId)}
                  account={accountById.get(t.accountId)} from={accountById.get(t.fromAccountId)}
                  to={accountById.get(t.toAccountId)}
                  onPress={() => router.push(`/transaction/${t.id}`)} />
              ))}
            </View>
          ) : null}

          {summary && !spent && !recent.length && onThisMonth ? (
            <EmptyState title="Ready when you are" text="Type an amount and tap a category.">
              <View style={{ alignSelf: 'stretch' }}>
                <Button label="Add expense" onPress={() => router.navigate('/add')} />
              </View>
            </EmptyState>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
