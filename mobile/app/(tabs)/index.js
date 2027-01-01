import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { EmptyState } from '../../src/components/EmptyState';
import { Icon } from '../../src/components/Icon';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { TextButton } from '../../src/components/TextButton';
import { SyncBanner } from '../../src/offline/SyncBanner';
import { useAccountsWithPending, usePending } from '../../src/offline/useOffline';
import { useSession } from '../../src/auth/useSession';
import { useTheme } from '../../src/theme/useTheme';

// Home before any spending is recorded, as in the "Ready" mockup: the total, then a nudge to add.
// The navy month header arrives with transactions in Phase 6.
export default function Home() {
  const theme = useTheme();
  const { user } = useSession();
  // Entries waiting to upload are already in the total, so the screen agrees with History.
  const accounts = useAccountsWithPending();
  const pending = usePending();
  return (
    <Screen edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Heading>Home</Heading>
        <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.surface }}>
          <Icon name="person" color={theme.colors.text} />
        </Pressable>
      </View>

      {user && !user.emailVerified ? (
        <Notice icon="mail" title="Confirm your email" detail={`We sent a 6-digit code to ${user.email}.`}>
          <TextButton align="start" label="Enter the code" onPress={() => router.push('/confirm-email')} />
        </Notice>
      ) : null}

      <SyncBanner pending={pending} />

      <Pressable accessibilityRole="button" onPress={() => router.push('/accounts')}
        accessibilityLabel={accounts.data ? `Total balance ${formatRupees(accounts.data.total)}. Opens your accounts.` : 'Your accounts'}>
        <AppText color="textMuted">Total balance</AppText>
        {accounts.data ? (
          <AppText variant="figure" style={{ fontSize: 40, lineHeight: 48, letterSpacing: -1.2 }}>
            {formatRupees(accounts.data.total)}
          </AppText>
        ) : (
          <AppText variant="strong">{accounts.error ? "Can't load your balance right now." : 'Loading…'}</AppText>
        )}
      </Pressable>

      <EmptyState title="Ready when you are" text="Type an amount and tap a category.">
        <View style={{ alignSelf: 'stretch' }}>
          <Button label="Add expense" onPress={() => router.navigate('/add')} />
        </View>
      </EmptyState>
    </Screen>
  );
}
