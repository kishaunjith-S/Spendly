import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useAccounts } from '../src/api/accounts';
import { typeLabel } from '../src/accounts/types';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { useTheme } from '../src/theme/useTheme';

function AccountRow({ account }) {
  const theme = useTheme();
  const balance = formatRupees(account.balance);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${account.name}, ${typeLabel(account.type)}, ${balance}`}
      onPress={() => router.push(`/account/${account.id}`)}
      style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.md }}>
      <View style={{ flex: 1 }}>
        <AppText variant="strong">{account.name}</AppText>
        <AppText variant="small" color="textMuted">{typeLabel(account.type)}</AppText>
      </View>
      <AppText variant="strong" style={{ fontVariant: ['tabular-nums'] }}>{balance}</AppText>
    </Pressable>
  );
}

export default function Accounts() {
  const { data, error, isPending } = useAccounts({ includeArchived: true });
  const open = data?.accounts.filter((a) => !a.archived) ?? [];
  const archived = data?.accounts.filter((a) => a.archived) ?? [];

  return (
    <Screen edges={[]}>
      {error ? <Notice tone="alert" title={error.title ?? 'Something went wrong'} detail={error.detail} /> : null}
      {data ? (
        <Card tone="hero">
          <AppText variant="label" color="onHeroMuted">Total after card dues</AppText>
          <AppText variant="figure" color="onHero">{formatRupees(data.total)}</AppText>
          {data.cardDues !== '0.00' ? (
            <AppText variant="small" color="onHeroMuted">{`Card dues ${formatRupees(data.cardDues)}`}</AppText>
          ) : null}
        </Card>
      ) : null}
      {isPending ? <AppText color="textMuted">Loading your accounts…</AppText> : null}
      {open.length ? <Card>{open.map((a) => <AccountRow key={a.id} account={a} />)}</Card> : null}
      <Button label="Add account" onPress={() => router.push('/account-new')} />
      {archived.length ? (
        <>
          <AppText variant="label" color="textMuted" accessibilityRole="header">Archived</AppText>
          <Card>{archived.map((a) => <AccountRow key={a.id} account={a} />)}</Card>
        </>
      ) : null}
      <AppText variant="small" color="textMuted">Spendly never asks for card numbers, PINs or bank passwords.</AppText>
    </Screen>
  );
}
