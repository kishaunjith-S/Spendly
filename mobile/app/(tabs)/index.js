import { formatRupees } from '@spendly/design';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Heading } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Icon } from '../../src/components/Icon';
import { Screen } from '../../src/components/Screen';
import { useAccounts } from '../../src/api/accounts';
import { useSession } from '../../src/auth/useSession';
import { useTheme } from '../../src/theme/useTheme';

export default function Home() {
  const theme = useTheme();
  const { user } = useSession();
  const accounts = useAccounts();
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Heading>Spendly</Heading>
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push('/settings')}
            hitSlop={8}
            style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill, backgroundColor: theme.colors.surface }}
          >
            <Icon name="person" color={theme.colors.text} />
          </Pressable>
      </View>

      {user && !user.emailVerified ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Confirm your email. We sent you a 6-digit code."
          onPress={() => router.push('/confirm-email')}
          style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, padding: theme.space.md,
            borderLeftWidth: 4, borderLeftColor: theme.colors.action, gap: theme.space.xs }}>
          <AppText variant="strong">Confirm your email</AppText>
          <AppText variant="small" color="textMuted">We sent you a 6-digit code. Tap to enter it.</AppText>
        </Pressable>
      ) : null}

      <Pressable accessibilityRole="button"
        accessibilityLabel={accounts.data ? `Total balance ${formatRupees(accounts.data.total)}. Opens your accounts.` : 'Your accounts'}
        onPress={() => router.push('/accounts')}>
        <Card tone="hero">
          <AppText variant="label" color="onHeroMuted">Total balance</AppText>
          {accounts.data ? (
            <AppText variant="figure" color="onHero">{formatRupees(accounts.data.total)}</AppText>
          ) : (
            <AppText variant="strong" color="onHero">{accounts.error ? "Can't load your balance right now." : 'Loading…'}</AppText>
          )}
          <AppText variant="small" color="onHeroMuted">After card dues. Tap to see your accounts.</AppText>
        </Card>
      </Pressable>

      <Card>
        <AppText variant="strong">Ready when you are</AppText>
        <AppText color="textMuted">Quick add is next: record an expense in a few taps, even offline.</AppText>
      </Card>
    </Screen>
  );
}
