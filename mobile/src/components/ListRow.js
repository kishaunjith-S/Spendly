import { Children, Fragment } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** A tile holding an icon, as beside accounts and transactions (.tx-icon). */
export function IconTile({ name }) {
  const theme = useTheme();
  return (
    <View style={{ width: 40, height: 40, borderRadius: theme.radius.md, backgroundColor: theme.colors.surface,
      alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} color={theme.colors.text} size={22} />
    </View>
  );
}

/** The kit's list row (.list-row): optional icon, title and note, a value, and a chevron. */
export function ListRow({ title, note, value, icon, onPress, label, arrow = true, strongValue = false }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? [title, note, value].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: theme.space.md,
        paddingVertical: theme.space.sm, opacity: pressed ? 0.6 : 1 })}>
      {icon ? <IconTile name={icon} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant={note ? 'strong' : 'body'}>{title}</AppText>
        {note ? <AppText variant="small" color="textMuted">{note}</AppText> : null}
      </View>
      {value ? (
        <AppText variant={strongValue ? 'strong' : 'body'} color={strongValue ? 'text' : 'textMuted'}
          style={{ fontVariant: ['tabular-nums'], textAlign: 'right' }}>{value}</AppText>
      ) : null}
      {arrow ? <Icon name="next" color={theme.colors.textMuted} size={18} /> : null}
    </Pressable>
  );
}

/** Rows separated by thin lines (.list). */
export function List({ children }) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 ? <View style={{ height: 1, backgroundColor: theme.colors.line }} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}
