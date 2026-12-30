// When something happened: a date button and a time button, never later than now.
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { formatDate, fromPickerDate } from '../money/dates';
import { useTheme } from '../theme/useTheme';

/** '1:10 pm', as the mockups write times. */
export function formatTime(date) {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${((hours + 11) % 12) + 1}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
}

/** 'Today' or '27 Nov 2026', for the phone's own calendar day of this moment. */
export function dayName(date, now = new Date()) {
  const day = fromPickerDate(date);
  return day === fromPickerDate(now) ? 'Today' : formatDate(day);
}

function Picker({ label, text, onPress }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${text}`} onPress={onPress}
      style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        gap: theme.space.sm, paddingHorizontal: theme.space.lg, borderRadius: theme.radius.md,
        backgroundColor: theme.colors.bg, borderWidth: 1, borderColor: theme.colors.control }}>
      <AppText>{text}</AppText>
      <Icon name="down" color={theme.colors.textMuted} size={18} />
    </Pressable>
  );
}

export function WhenField({ value, onChange }) {
  const theme = useTheme();
  const open = (mode) =>
    DateTimePickerAndroid.open({
      value,
      mode,
      maximumDate: new Date(),
      onChange: (event, picked) => {
        if (event.type !== 'set' || !picked) return;
        const next = new Date(value);
        if (mode === 'date') next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
        else next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
        onChange(next > new Date() ? new Date() : next);
      },
    });
  return (
    <View style={{ gap: theme.space.xs }}>
      <AppText variant="small">When</AppText>
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <Picker label="Date" text={dayName(value)} onPress={() => open('date')} />
        <Picker label="Time" text={formatTime(value)} onPress={() => open('time')} />
      </View>
    </View>
  );
}
