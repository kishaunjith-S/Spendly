import { Pressable } from 'react-native';

import { AppText } from './AppText';

/** The kit's link (.link): bold and underlined, at least 44 points to tap. */
export function TextButton({ label, onPress, color = 'text', align = 'center' }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}
      style={{ minHeight: 44, justifyContent: 'center', alignSelf: align === 'start' ? 'flex-start' : 'center' }}>
      <AppText variant="strong" color={color} style={{ textDecorationLine: 'underline' }}>{label}</AppText>
    </Pressable>
  );
}
