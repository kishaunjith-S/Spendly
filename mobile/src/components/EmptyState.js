import { View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** The kit's empty state (.empty): an optional icon, a centred title, a line of help, and an optional action. */
export function EmptyState({ title, text, icon, children }) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.xxl, paddingHorizontal: theme.space.lg }}>
      {icon ? (
        <View style={{ width: 64, height: 64, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface,
          alignItems: 'center', justifyContent: 'center', marginBottom: theme.space.sm }}>
          <Icon name={icon} color={theme.colors.text} size={32} />
        </View>
      ) : null}
      <AppText variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{title}</AppText>
      <AppText color="textMuted" style={{ textAlign: 'center', maxWidth: 280, marginBottom: theme.space.md }}>{text}</AppText>
      {children}
    </View>
  );
}
