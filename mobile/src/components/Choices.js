import { Pressable, View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/** A row of chips where one is chosen, read out as radio buttons. */
export function Choices({ label, options, value, onChange }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space.xs }}>
      <AppText variant="small" color="textMuted">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }} onPress={() => onChange(option.id)}
              style={{ minHeight: 44, paddingHorizontal: theme.space.md, justifyContent: 'center', borderRadius: theme.radius.pill,
                backgroundColor: selected ? theme.colors.action : theme.colors.surface }}>
              <AppText variant="strong" color={selected ? 'onAction' : 'text'}>{option.label}</AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
