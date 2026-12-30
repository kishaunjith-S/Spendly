import { Pressable } from 'react-native';

import { AppText } from './AppText';

/** The kit's link (.link): bold and underlined, at least 44 points to tap. */
/** spokenLabel replaces the visible words for screen readers when they'd be unclear alone. */
export function TextButton({ label, onPress, color = 'text', align = 'center', spokenLabel }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spokenLabel} onPress={onPress} hitSlop={8}
      style={{ minHeight: 44, justifyContent: 'center', alignSelf: align === 'start' ? 'flex-start' : 'center' }}>
      <AppText variant="strong" color={color} style={{ textDecorationLine: 'underline' }}>{label}</AppText>
    </Pressable>
  );
}
