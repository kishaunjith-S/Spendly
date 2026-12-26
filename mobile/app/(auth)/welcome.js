import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { TextButton } from '../../src/components/TextButton';
import { useTheme } from '../../src/theme/useTheme';

export default function Welcome() {
  const theme = useTheme();
  return (
    <Screen>
      <Card tone="hero" style={{ paddingVertical: theme.space.xxxl, gap: theme.space.md }}>
        <AppText variant="label" color="onHeroMuted">SPENDLY</AppText>
        <AppText variant="title" color="onHero" accessibilityRole="header">Know your money. Own your spending.</AppText>
        <AppText color="onHeroMuted">Record an expense in a few taps, see what's left this month, and keep every account in one place.</AppText>
      </Card>
      <View style={{ gap: theme.space.sm }}>
        <Button label="Create account" onPress={() => router.push('/register')} />
        <TextButton label="Log in" onPress={() => router.push('/login')} />
      </View>
      <AppText variant="small" color="textMuted" style={{ textAlign: 'center' }}>
        Spendly never asks for bank passwords, UPI PINs or card numbers.
      </AppText>
    </Screen>
  );
}
