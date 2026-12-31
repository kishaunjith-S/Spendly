// Every income and expense, newest first, grouped by day (the mockups' History).
import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { SectionList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccounts } from '../../src/api/accounts';
import { useCategories } from '../../src/api/categories';
import { useTransactionPages } from '../../src/api/transactions';
import { AppText, Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Placeholder } from '../../src/components/Placeholder';
import { Screen } from '../../src/components/Screen';
import { dayLabel, deviceTimeZone, todayIn } from '../../src/money/dates';
import { TransactionRow } from '../../src/transactions/TransactionRow';
import { useTheme } from '../../src/theme/useTheme';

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

export default function History() {
  const theme = useTheme();
  const pages = useTransactionPages();
  const categories = useCategories();
  const accounts = useAccounts({ includeArchived: true });
  const sections = useMemo(() => byDay(pages.data?.pages ?? []), [pages.data]);
  const categoryById = useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c])), [categories.data]);
  const accountById = useMemo(() => new Map((accounts.data?.accounts ?? []).map((a) => [a.id, a])), [accounts.data]);
  const today = todayIn(deviceTimeZone());

  if (pages.isPending || pages.error) {
    return (
      <Screen edges={['top']}>
        <Heading>History</Heading>
        {pages.error ? (
          <Notice tone="alert" title={pages.error.title ?? 'Something went wrong'} detail={pages.error.detail} />
        ) : <AppText color="textMuted">Loading your history…</AppText>}
      </Screen>
    );
  }

  if (sections.length === 0) {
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
        contentContainerStyle={{ paddingTop: theme.space.sm, paddingHorizontal: 20, paddingBottom: theme.space.xl }}
        ListHeaderComponent={<Heading style={{ marginBottom: theme.space.md }}>History</Heading>}
        renderSectionHeader={({ section }) => (
          <View accessibilityRole="header"
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: theme.space.lg, paddingBottom: theme.space.xs }}>
            <AppText variant="small" color="textMuted">{dayLabel(section.date, today)}</AppText>
            {section.spending !== '0.00' ? (
              <AppText variant="small" color="textMuted" style={{ fontVariant: ['tabular-nums'] }}>
                {formatRupees(section.spending)}
              </AppText>
            ) : null}
          </View>
        )}
        renderItem={({ item }) => (
          <TransactionRow transaction={item} category={categoryById.get(item.categoryId)}
            account={accountById.get(item.accountId)} from={accountById.get(item.fromAccountId)}
            to={accountById.get(item.toAccountId)} onPress={() => router.push(`/transaction/${item.id}`)} />
        )}
        onEndReached={() => {
          if (pages.hasNextPage && !pages.isFetchingNextPage) pages.fetchNextPage();
        }}
        ListFooterComponent={pages.isFetchingNextPage ? <AppText color="textMuted">Loading more…</AppText> : null}
      />
    </SafeAreaView>
  );
}
