import { ActivityIndicator, Pressable } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/**
 * The kit's button (design/kit/kit.css .btn): 48 tall, rounded corners, full width in a column.
 * tone: 'primary' (mint), 'quiet' (grey), 'danger' (grey with red text), or 'heroQuiet' (on navy).
 * busy shows a spinner and blocks presses.
 */
export function Button({ label, onPress, disabled, busy, tone = 'primary' }) {
  const theme = useTheme();
  const look = {
    primary: [theme.colors.action, 'onAction'],
    quiet: [theme.colors.surface, 'text'],
    danger: [theme.colors.surface, 'alert'],
    heroQuiet: [theme.colors.heroQuiet, 'onHero'],
  }[tone];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => ({
        minHeight: 48,
        flexDirection: 'row',
        gap: theme.space.sm,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: theme.space.md,
        paddingHorizontal: theme.space.xl,
        borderRadius: theme.radius.md,
        backgroundColor: look[0],
        opacity: disabled ? 0.45 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      {busy ? <ActivityIndicator size="small" color={theme.colors[look[1]]} /> : null}
      <AppText variant="strong" color={look[1]}>{label}</AppText>
    </Pressable>
  );
}
