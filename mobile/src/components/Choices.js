import { Pressable, View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/** A row of chips (.chips) where one is chosen, read out as radio buttons. The chosen one is dark. */
export function Choices({ label, options, value, onChange }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space.xs }}>
      <AppText variant="small">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }} onPress={() => onChange(option.id)}
              style={{ minHeight: 44, paddingVertical: theme.space.sm, paddingHorizontal: theme.space.lg, justifyContent: 'center',
                borderRadius: theme.radius.pill, backgroundColor: selected ? theme.colors.text : theme.colors.surface }}>
              <AppText variant="small" color={selected ? 'bg' : 'text'}>{option.label}</AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
