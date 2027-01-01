// The month picker shared by Home and Budgets.
import { Pressable, View } from 'react-native';

import { monthLabel, shiftMonth } from '../money/months';
import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/**
 * ‹ December 2026 ›: never past this month, never before the first month with an entry (firstMonth;
 * null allows no earlier month). Tapping the month returns to this month. onHero: white, for navy.
 */
export function MonthPicker({ month, thisMonth, firstMonth, onChange, onHero = false }) {
  const color = onHero ? 'onHero' : 'text';
  const theme = useTheme();
  const canGoBack = Boolean(firstMonth) && month > firstMonth;
  const canGoOn = month < thisMonth;
  const arrow = (label, name, enabled, step) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !enabled }}
      disabled={!enabled} onPress={() => onChange(shiftMonth(month, step))} hitSlop={8}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.35 }}>
      <Icon name={name} color={theme.colors[color]} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -12 }}>
      {arrow('Previous month', 'back', canGoBack, -1)}
      <Pressable accessibilityRole="button" accessibilityLabel={`${monthLabel(month)}. Shows this month.`}
        onPress={() => onChange(thisMonth)} style={{ minHeight: 44, justifyContent: 'center' }}>
        <AppText variant="strong" color={color}>{monthLabel(month)}</AppText>
      </Pressable>
      {arrow('Next month', 'next', canGoOn, 1)}
    </View>
  );
}
