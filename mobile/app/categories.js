// The person's categories, Expense or Income (the "Categories" mockup), with archived ones below.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { formatRupees } from '@spendly/design';

import { budgetFor, useBudgets } from '../src/api/budgets';
import { useCategories } from '../src/api/categories';
import { toApiError } from '../src/api/errors';
import { AppText, Heading } from '../src/components/AppText';
import { Choices } from '../src/components/Choices';
import { List, ListRow } from '../src/components/ListRow';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextButton } from '../src/components/TextButton';
import { deviceTimeZone, todayIn } from '../src/money/dates';
import { monthOf } from '../src/money/months';

const KINDS = [{ id: 'expense', label: 'Expense' }, { id: 'income', label: 'Income' }];

function Rows({ categories, budgets }) {
  return (
    <List>
      {categories.map((c) => {
        const budget = budgetFor(budgets, c.id);
        const note = budget ? `${formatRupees(budget.amount)} budget` : null;
        return (
          <ListRow key={c.id} icon={c.icon} title={c.name} note={note} label={[c.name, note].filter(Boolean).join(', ')}
            onPress={() => router.push(`/category/${c.id}`)} />
        );
      })}
    </List>
  );
}

export default function Categories() {
  const [kind, setKind] = useState('expense');
  const { data, error, isPending } = useCategories({ includeArchived: true });
  const budgets = useBudgets(monthOf(todayIn(deviceTimeZone()))); // which have a budget this month
  const ofKind = (data ?? []).filter((c) => c.kind === kind).sort((a, b) => a.position - b.position);
  const open = ofKind.filter((c) => !c.archived);
  const archived = ofKind.filter((c) => c.archived);

  return (
    <Screen back backTo="/settings">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Heading>Categories</Heading>
        <TextButton label="Add" onPress={() => router.push(`/category-new?kind=${kind}`)} />
      </View>
      <Choices label="Type" hideLabel options={KINDS} value={kind} onChange={setKind} />
      {error ? <Notice tone="alert" title={toApiError(error).title ?? 'Something went wrong'} /> : null}
      {isPending ? <AppText color="textMuted">Loading your categories…</AppText> : null}
      {open.length ? <Rows categories={open} budgets={budgets.data} /> : null}
      {archived.length ? (
        <View>
          <AppText variant="strong" accessibilityRole="header">Archived</AppText>
          <Rows categories={archived} budgets={budgets.data} />
        </View>
      ) : null}
    </Screen>
  );
}
