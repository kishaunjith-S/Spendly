import { Pressable } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/** The mint main button. At least 44 points tall, as the design system requires. */
export function Button({ label, onPress, disabled }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: theme.space.xl,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.action,
        opacity: pressed || disabled ? 0.7 : 1,
      })}
    >
      <AppText variant="strong" color="onAction">{label}</AppText>
    </Pressable>
  );
}
