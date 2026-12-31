// A labelled box that opens a list to choose from (the mockups' .picker), such as Category.
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { PickerSheet } from '../components/Sheet';
import { useTheme } from '../theme/useTheme';

export function PickerField({ label, options, value, onChange, error }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const text = options.find((o) => o.value === value)?.label ?? 'Choose';
  return (
    <View style={{ flex: 1, gap: theme.space.xs }}>
      <AppText variant="small">{label}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${text}`} accessibilityHint={error}
        onPress={() => setOpen(true)}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          gap: theme.space.sm, paddingHorizontal: theme.space.lg, borderRadius: theme.radius.md,
          backgroundColor: theme.colors.bg, borderWidth: error ? 2 : 1, borderColor: error ? theme.colors.alert : theme.colors.control }}>
        <AppText numberOfLines={1} style={{ flex: 1 }}>{text}</AppText>
        <Icon name="down" color={theme.colors.textMuted} size={18} />
      </Pressable>
      {error ? <AppText variant="small" color="alert">{error}</AppText> : null}
      <PickerSheet visible={open} title={label} options={options} selected={value} onClose={() => setOpen(false)}
        onPick={(picked) => { setOpen(false); onChange(picked); }} />
    </View>
  );
}
