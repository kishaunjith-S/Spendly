import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
import { Button } from '../../src/components/Button';
import { CategoryTile } from '../../src/components/CategoryTile';
import { Logo } from '../../src/components/Logo';
import { Screen } from '../../src/components/Screen';
import { useTheme } from '../../src/theme/useTheme';

// The first screen, all navy, as in the Phase 2 mockup: the promise, a peek at quick add, two buttons.
export default function Welcome() {
  const theme = useTheme();
  return (
    <Screen background="hero">
      <StatusBar style="light" />
      <View style={{ gap: theme.space.md }}>
        <Logo />
        <AppText variant="figure" color="onHero" accessibilityRole="header"
          style={{ fontSize: 36, lineHeight: 40, letterSpacing: -1.2 }}>
          Know your money. Own your spending.
        </AppText>
        <AppText color="onHeroMuted">Record an expense in seconds, even offline.</AppText>
      </View>
      {/* A picture of quick add, not buttons: screen readers skip it. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ backgroundColor: theme.colors.bg, borderRadius: theme.radius.sheet, padding: theme.space.lg, gap: theme.space.md }}>
        <AppText variant="figure" style={{ textAlign: 'center', letterSpacing: -0.9 }}>₹250</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          <CategoryTile decorative chosen name="Food" icon="food" />
          <CategoryTile decorative name="Transport" icon="transport" />
          <CategoryTile decorative name="Groceries" icon="groceries" />
          <CategoryTile decorative name="Shopping" icon="shopping" />
        </View>
      </View>
      <Bottom>
        <Button label="Create account" onPress={() => router.push('/register')} />
        <Button tone="heroQuiet" label="Log in" onPress={() => router.push('/login')} />
      </Bottom>
    </Screen>
  );
}
