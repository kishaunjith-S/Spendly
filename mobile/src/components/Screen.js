import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/useTheme';
import { BackButton } from './BackButton';

/**
 * A scrolling page with the theme's background, so large text never gets cut off.
 * The page moves up above the keyboard, and a tap on a button or another box works the
 * first time even while the keyboard is open. back adds the chevron at the top left,
 * returning to backTo when there's no screen behind.
 */
export function Screen({ children, edges = ['top', 'bottom'], back, backTo = '/', background = 'bg' }) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: theme.colors[background] }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          testID="page"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingTop: theme.space.sm, paddingHorizontal: 20, paddingBottom: theme.space.xl, gap: theme.space.lg, flexGrow: 1 }}
        >
          {back ? <BackButton fallback={backTo} /> : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
