import { View } from 'react-native';

import { useTheme } from '../theme/useTheme';

/** A rounded panel. tone="hero" is the navy balance panel from the mockups. */
export function Card({ children, tone = 'surface', style }) {
  const theme = useTheme();
  return (
    <View style={[{ backgroundColor: theme.colors[tone], borderRadius: theme.radius.lg, padding: theme.space.lg, gap: theme.space.sm }, style]}>
      {children}
    </View>
  );
}
