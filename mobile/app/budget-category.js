// Which category to budget for: the open expense categories, saying which already have one.
import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';

import { budgetFor, useBudgets } from '../src/api/budgets';
import { openOfKind, useCategories } from '../src/api/categories';
import { Heading } from '../src/components/AppText';
import { List, ListRow } from '../src/components/ListRow';
import { Screen } from '../src/components/Screen';
import { deviceTimeZone, todayIn } from '../src/money/dates';
import { monthOf } from '../src/money/months';

export default function BudgetCategory() {
  const month = monthOf(todayIn(deviceTimeZone()));
  const categories = useCategories();
  const budgets = useBudgets(month);
  const open = openOfKind(categories.data, 'expense').sort((a, b) => a.position - b.position);
  return (
    <Screen back backTo="/budgets">
      <Heading>Budget for</Heading>
      <List>
        {open.map((c) => {
          const budget = budgetFor(budgets.data, c.id);
          return (
            <ListRow key={c.id} icon={c.icon} title={c.name} note={budget ? `${formatRupees(budget.amount)} budget` : null}
              onPress={() => router.replace(`/budget?category=${c.id}&month=${month}`)} />
          );
        })}
      </List>
    </Screen>
  );
}
