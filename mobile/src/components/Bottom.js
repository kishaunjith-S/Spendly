import { View } from 'react-native';

import { useTheme } from '../theme/useTheme';

/** The mockups' bottom area (.bottom): the main actions, pushed to the foot of the screen. */
export function Bottom({ children }) {
  const theme = useTheme();
  return <View style={{ marginTop: 'auto', gap: theme.space.sm, paddingTop: theme.space.lg }}>{children}</View>;
}
