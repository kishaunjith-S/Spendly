// The person's categories, Expense or Income (the "Categories" mockup), with archived ones below.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useCategories } from '../src/api/categories';
import { toApiError } from '../src/api/errors';
import { AppText, Heading } from '../src/components/AppText';
import { Choices } from '../src/components/Choices';
import { List, ListRow } from '../src/components/ListRow';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextButton } from '../src/components/TextButton';

const KINDS = [{ id: 'expense', label: 'Expense' }, { id: 'income', label: 'Income' }];

function Rows({ categories }) {
  return (
    <List>
      {categories.map((c) => (
        <ListRow key={c.id} icon={c.icon} title={c.name} label={c.name} onPress={() => router.push(`/category/${c.id}`)} />
      ))}
    </List>
  );
}

export default function Categories() {
  const [kind, setKind] = useState('expense');
  const { data, error, isPending } = useCategories({ includeArchived: true });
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
      {open.length ? <Rows categories={open} /> : null}
      {archived.length ? (
        <View>
          <AppText variant="strong" accessibilityRole="header">Archived</AppText>
          <Rows categories={archived} />
        </View>
      ) : null}
    </Screen>
  );
}
