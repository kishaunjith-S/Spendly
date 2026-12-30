import { Pressable } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** The kit's category tile (.cat): icon over a short name. Turns mint when pressed or chosen. */
export function CategoryTile({ name, icon, onPress, chosen = false, decorative = false }) {
  const theme = useTheme();
  const filled = (pressed) => chosen || pressed;
  return (
    <Pressable
      accessibilityRole={decorative ? undefined : 'button'}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'auto'}
      disabled={decorative}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, minWidth: 64, minHeight: 64, alignItems: 'center', gap: theme.space.xs,
        paddingTop: theme.space.md, paddingBottom: theme.space.sm, paddingHorizontal: 2, borderRadius: theme.radius.lg,
        backgroundColor: filled(pressed) ? theme.colors.action : theme.colors.surface })}
    >
      {({ pressed }) => (
        <>
          <Icon name={icon} color={theme.colors[filled(pressed) ? 'onAction' : 'text']} />
          <AppText variant="label" color={filled(pressed) ? 'onAction' : 'text'}>{name}</AppText>
        </>
      )}
    </Pressable>
  );
}
