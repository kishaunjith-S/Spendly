import { View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/** The kit's empty state (.empty): a centred title, a line of help, and an optional action. */
export function EmptyState({ title, text, children }) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.xxl, paddingHorizontal: theme.space.lg }}>
      <AppText variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{title}</AppText>
      <AppText color="textMuted" style={{ textAlign: 'center', maxWidth: 280, marginBottom: theme.space.md }}>{text}</AppText>
      {children}
    </View>
  );
}
