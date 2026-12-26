import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/useTheme';

/** A scrolling page with the theme's background, so large text never gets cut off. */
export function Screen({ children, edges = ['top'] }) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: theme.space.lg, gap: theme.space.lg }}>{children}</ScrollView>
    </SafeAreaView>
  );
}
