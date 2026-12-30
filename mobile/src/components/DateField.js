import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, View } from 'react-native';

import { formatDate, fromPickerDate, toPickerDate } from '../money/dates';
import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** A date shown as '1 Dec 2026' that opens Android's calendar (.picker). value and latest are 'YYYY-MM-DD'. */
export function DateField({ label, value, onChange, latest, error }) {
  const theme = useTheme();
  const open = () =>
    DateTimePickerAndroid.open({
      value: toPickerDate(value),
      maximumDate: latest ? toPickerDate(latest) : undefined,
      mode: 'date',
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(fromPickerDate(date));
      },
    });
  return (
    <View style={{ gap: theme.space.xs }}>
      <AppText variant="small">{label}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${formatDate(value)}`} accessibilityHint={error ?? 'Opens a calendar'}
        onPress={open}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.md,
          paddingHorizontal: theme.space.lg, borderRadius: theme.radius.md,
          backgroundColor: theme.colors.bg, borderWidth: error ? 2 : 1, borderColor: error ? theme.colors.alert : theme.colors.control }}>
        <AppText>{formatDate(value)}</AppText>
        <Icon name="down" color={theme.colors.textMuted} size={18} />
      </Pressable>
      {error ? <AppText variant="small" color="alert">{error}</AppText> : null}
    </View>
  );
}
