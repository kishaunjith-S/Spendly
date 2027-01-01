import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { View } from 'react-native';

import { useAccountsWithPending } from '../src/offline/useOffline';
import { typeIcon, typeLabel } from '../src/accounts/types';
import { AppText, Heading } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { List, ListRow } from '../src/components/ListRow';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextButton } from '../src/components/TextButton';

// No phone mockup draws this list, so it is built from the kit: the Categories screen's
// title bar with Add, the total in large figures, and list rows with an icon for each type.
function AccountRows({ accounts }) {
  return (
    <List>
      {accounts.map((account) => (
        <ListRow key={account.id} icon={typeIcon(account.type)} title={account.name} note={typeLabel(account.type)}
          value={formatRupees(account.balance)} strongValue onPress={() => router.push(`/account/${account.id}`)} />
      ))}
    </List>
  );
}

export default function Accounts() {
  const { data, error, isPending } = useAccountsWithPending({ includeArchived: true });
  const open = data?.accounts.filter((a) => !a.archived) ?? [];
  const archived = data?.accounts.filter((a) => a.archived) ?? [];

  return (
    <Screen back>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Heading>Accounts</Heading>
        <TextButton label="Add account" onPress={() => router.push('/account-new')} />
      </View>
      {error ? <Notice tone="alert" title={error.title ?? 'Something went wrong'} detail={error.detail} /> : null}
      {data ? (
        <View>
          <AppText color="textMuted">Total balance</AppText>
          <AppText variant="figure" style={{ fontSize: 40, lineHeight: 48, letterSpacing: -1.2 }}>{formatRupees(data.total)}</AppText>
          {data.cardDues !== '0.00' ? (
            <AppText color="textMuted">{`after ${formatRupees(data.cardDues.replace(/^-/, ''))} in card dues`}</AppText>
          ) : null}
        </View>
      ) : null}
      {isPending ? <AppText color="textMuted">Loading your accounts…</AppText> : null}
      {open.length ? <AccountRows accounts={open} /> : null}
      {open.length ? <Button tone="quiet" label="Move money" onPress={() => router.push('/move-money')} /> : null}
      {archived.length ? (
        <View>
          <AppText variant="strong" accessibilityRole="header">Archived</AppText>
          <AccountRows accounts={archived} />
        </View>
      ) : null}
      <AppText variant="small" color="textMuted" style={{ marginTop: 'auto' }}>
        Spendly never asks for card numbers, PINs or bank passwords.
      </AppText>
    </Screen>
  );
}
