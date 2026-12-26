import { forwardRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/**
 * A labelled text box with its error underneath. secure adds a Show/Hide button.
 * The border uses the design system's control colour, and thickens while you type in it.
 */
export const TextField = forwardRef(function TextField({ label, value, onChangeText, error, secure, hint, onFocus, onBlur, ...props }, ref) {
  const theme = useTheme();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const borderColor = error ? theme.colors.alert : focused ? theme.colors.text : theme.colors.control;
  return (
    <View style={{ gap: theme.space.xs }}>
      <AppText variant="small" color="textMuted">{label}</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, borderRadius: theme.radius.md,
        backgroundColor: theme.colors.bg, borderWidth: error || focused ? 2 : 1, borderColor }}>
        <TextInput
          ref={ref}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure && hidden}
          placeholderTextColor={theme.colors.textMuted}
          style={[theme.text.body, { flex: 1, color: theme.colors.text, paddingHorizontal: theme.space.md, minHeight: 48 }]}
          {...props}
        />
        {secure ? (
          <Pressable accessibilityRole="button" accessibilityLabel={hidden ? `Show ${label.toLowerCase()}` : `Hide ${label.toLowerCase()}`}
            onPress={() => setHidden((h) => !h)} style={{ minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="small" color="textMuted">{hidden ? 'Show' : 'Hide'}</AppText>
          </Pressable>
        ) : null}
      </View>
      {error ? <AppText variant="small" color="alert">{error}</AppText> : null}
    </View>
  );
});
