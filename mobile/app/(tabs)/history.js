// Every transaction, newest first, grouped by day (the mockups' History), with a search box and
// filters. Sorted by amount it's one flat list instead, with the date on each row.
import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { SectionList, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccounts } from '../../src/api/accounts';
import { useCategories } from '../../src/api/categories';
import { toApiError } from '../../src/api/errors';
import { useTransactionPages } from '../../src/api/transactions';
import { FixSheet } from '../../src/offline/FixSheet';
import { SyncBanner } from '../../src/offline/SyncBanner';
import { usePending } from '../../src/offline/useOffline';
import { withPending } from '../../src/offline/view';
import { AppText, Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { EmptyState } from '../../src/components/EmptyState';
import { Icon } from '../../src/components/Icon';
import { Notice } from '../../src/components/Notice';
import { Placeholder } from '../../src/components/Placeholder';
import { Screen } from '../../src/components/Screen';
import { TextButton } from '../../src/components/TextButton';
import { dayLabel, deviceTimeZone, todayIn } from '../../src/money/dates';
import { activeCount, byAmount, filterParams, NO_FILTERS, useHistoryFilters } from '../../src/transactions/filters';
import { TransactionRow } from '../../src/transactions/TransactionRow';
import { useTheme } from '../../src/theme/useTheme';

const SEARCH_LABEL = 'Search name, note or amount';
/** How long typing must pause before History searches. */
const SEARCH_PAUSE_MS = 300;

/** Pages of transactions become one section per day, each with that day's spending from the server. */
function byDay(pages) {
  const totals = new Map();
  const sections = [];
  for (const page of pages) {
    for (const day of page.dayTotals) totals.set(day.date, day);
    for (const item of page.items) {
      const last = sections[sections.length - 1];
      if (last?.date === item.localDate) last.data.push(item);
      else sections.push({ date: item.localDate, data: [item] });
    }
  }
  return sections.map((section) => ({ ...section, spending: totals.get(section.date)?.spending ?? '0.00' }));
}

/** One section with no header: sorted by amount, days don't group. */
function flat(pages) {
  const data = pages.flatMap((page) => page.items);
  return data.length ? [{ date: null, data }] : [];
}

function SearchBox({ value, onChange }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 48,
      paddingHorizontal: theme.space.lg, borderRadius: theme.radius.md, backgroundColor: theme.colors.surface }}>
      <Icon name="search" color={theme.colors.textMuted} size={20} />
      <TextInput accessibilityLabel={SEARCH_LABEL} placeholder={SEARCH_LABEL} value={value} onChangeText={onChange}
        maxLength={100}
        placeholderTextColor={theme.colors.textMuted} returnKeyType="search" autoCorrect={false}
        style={[theme.text.body, { flex: 1, minHeight: 48, color: theme.colors.text }]} />
    </View>
  );
}

/** "No matches", with a way back instead of a dead end (states.html). */
function NoMatches({ filters, setFilters }) {
  const text = filters.search.trim() ? `Nothing matches “${filters.search.trim()}”.` : 'Nothing matches these filters.';
  const dated = filters.dates !== 'all';
  return (
    <EmptyState icon="search" title="No matches" text={text}>
      {dated ? (
        <Button tone="quiet" label="Search all dates"
          onPress={() => setFilters((f) => ({ ...f, dates: 'all', from: null, to: null }))} />
      ) : (
        <Button tone="quiet" label="Clear filters" onPress={() => setFilters(NO_FILTERS)} />
      )}
    </EmptyState>
  );
}

/**
 * A failed load. The search box and Filters stay above it, and a search or filter can be cleared
 * here, so a refused or offline search is never a dead end.
 */
function LoadFailed({ error, filtering, setFilters }) {
  const apiError = toApiError(error);
  const fieldMessage = Object.values(apiError.fieldErrors ?? {})[0];
  return (
    <View style={{ gap: 12 }}>
      <Notice tone="alert" title={apiError.title ?? 'Something went wrong'} detail={fieldMessage ?? apiError.detail} />
      {filtering ? <Button tone="quiet" label="Clear filters" onPress={() => setFilters(NO_FILTERS)} /> : null}
    </View>
  );
}

export default function History() {
  const theme = useTheme();
  const [filters, setFilters] = useHistoryFilters();
  const [typed, setTyped] = useState(filters.search);
  const today = todayIn(deviceTimeZone());
  const params = useMemo(() => filterParams(filters, today), [filters, today]);
  const pages = useTransactionPages(params);
  // Archived categories too: past rows keep theirs.
  const categories = useCategories({ includeArchived: true });
  const accounts = useAccounts({ includeArchived: true });
  const amountOrder = byAmount(filters);
  const pending = usePending();
  const [fixing, setFixing] = useState(null); // the ID of a refused entry being fixed
  const filtering = Boolean(filters.search.trim()) || activeCount(filters) > 0;
  // Entries waiting to upload join the plain newest-first list; with a search or filter, or sorted by
  // amount, only changes to rows already shown are applied.
  const shownPages = useMemo(() => withPending(pages.data?.pages, pending, { insert: !filtering && !amountOrder }),
    [pages.data, pending, filtering, amountOrder]);
  const sections = useMemo(() => (amountOrder ? flat : byDay)(shownPages ?? []), [shownPages, amountOrder]);
  const categoryById = useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c])), [categories.data]);
  const accountById = useMemo(() => new Map((accounts.data?.accounts ?? []).map((a) => [a.id, a])), [accounts.data]);
  const count = activeCount(filters);

  // Search once typing pauses; follow the filters when they change elsewhere (Clear, a new login).
  useEffect(() => {
    if (typed === filters.search) return undefined;
    const timer = setTimeout(() => setFilters((f) => ({ ...f, search: typed })), SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setTyped(filters.search), [filters.search]);

  const failed = !pages.data && pages.error;
  // Offline, the request waits for the connection: show what the phone has rather than "Loading".
  const waitingForConnection = pages.fetchStatus === 'paused' || pending.size > 0;
  if (!pages.data && pages.isPending && !pages.error && !waitingForConnection) {
    return (
      <Screen edges={['top']}>
        <Heading>History</Heading>
        <AppText color="textMuted">Loading your history…</AppText>
      </Screen>
    );
  }

  if (sections.length === 0 && !filtering && !failed) {
    return (
      <Placeholder title="History" icon="history" heading="Nothing here yet" body="Expenses, income and transfers will appear here.">
        <View style={{ alignSelf: 'stretch' }}>
          <Button label="Add expense" onPress={() => router.navigate('/add')} />
        </View>
      </Placeholder>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <SectionList
        testID="history-list"
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: theme.space.sm, paddingHorizontal: 20, paddingBottom: theme.space.xl }}
        ListHeaderComponent={(
          <View style={{ gap: theme.space.md, marginBottom: theme.space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Heading>History</Heading>
              <TextButton label={count ? `Filters, ${count}` : 'Filters'} onPress={() => router.push('/history-filters')} />
            </View>
            <SearchBox value={typed} onChange={setTyped} />
            <SyncBanner pending={pending} />
          </View>
        )}
        ListEmptyComponent={failed ? <LoadFailed error={pages.error} filtering={filtering} setFilters={setFilters} />
          : <NoMatches filters={filters} setFilters={setFilters} />}
        renderSectionHeader={({ section }) => (section.date ? (
          <View accessibilityRole="header"
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: theme.space.lg, paddingBottom: theme.space.xs }}>
            <AppText variant="small" color="textMuted">{dayLabel(section.date, today)}</AppText>
            {section.spending !== '0.00' ? (
              <AppText variant="small" color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
                {formatRupees(section.spending)}
              </AppText>
            ) : null}
          </View>
        ) : null)}
        renderItem={({ item }) => (
          <TransactionRow transaction={item} category={categoryById.get(item.categoryId)}
            account={accountById.get(item.accountId)} from={accountById.get(item.fromAccountId)}
            to={accountById.get(item.toAccountId)} showDate={amountOrder}
            onPress={() => (item.sync === 'attention' ? setFixing(item.id) : router.push(`/transaction/${item.id}`))} />
        )}
        onEndReached={() => {
          if (pages.hasNextPage && !pages.isFetchingNextPage) pages.fetchNextPage();
        }}
        ListFooterComponent={pages.isFetchingNextPage ? <AppText color="textMuted">Loading more…</AppText> : null}
      />
      <FixSheet id={fixing} pending={fixing ? pending.get(fixing) ?? null : null} onClose={() => setFixing(null)} />
    </SafeAreaView>
  );
}
