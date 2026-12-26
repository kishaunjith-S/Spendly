import { Pressable } from 'react-native';

import { AppText } from './AppText';

/** A quieter button for secondary actions, such as "Forgot password?". */
export function TextButton({ label, onPress, color = 'text' }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}
      style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 8 }}>
      <AppText variant="strong" color={color} style={{ textDecorationLine: 'underline' }}>{label}</AppText>
    </Pressable>
  );
}
