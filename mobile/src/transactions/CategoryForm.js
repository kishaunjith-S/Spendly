// Name, icon and colour for a category (the "Edit category" mockup): ready-made icons and the
// six category colours, each named for screen readers and marked when chosen.
import { categoryColors } from '@spendly/design';
import { Pressable, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import { CATEGORY_ICONS, iconLabel } from './categoryIcons';

export const CATEGORY_OFFLINE = 'You’re offline. Changes to categories need a connection.';

/** A category's fields from the server, ready for the form. */
export function categoryValues(category) {
  return { name: category?.name ?? '', icon: category?.icon ?? 'more', colour: category?.colour ?? 'blue' };
}

function Choice({ label, chosen, onPress, children }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: chosen }}
      onPress={onPress}
      style={{ width: 48, height: 48, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center',
        backgroundColor: chosen ? theme.colors.text : theme.colors.surface }}>
      {children}
    </Pressable>
  );
}

/** values: { name, icon, colour }. onChange gets the whole new set. */
export function CategoryFields({ values, onChange, errors = {} }) {
  const theme = useTheme();
  return (
    <>
      <TextField label="Name" value={values.name} error={errors.name} maxLength={30}
        onChangeText={(name) => onChange({ ...values, name })} />
      <View style={{ gap: theme.space.xs }}>
        <AppText variant="small">Icon</AppText>
        {errors.icon ? <AppText variant="small" color="alert">{errors.icon}</AppText> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {CATEGORY_ICONS.map((name) => (
            <Choice key={name} label={iconLabel(name)} chosen={values.icon === name}
              onPress={() => onChange({ ...values, icon: name })}>
              <Icon name={name} color={values.icon === name ? theme.colors.bg : theme.colors.text} size={22} />
            </Choice>
          ))}
        </View>
      </View>
      <View style={{ gap: theme.space.xs }}>
        <AppText variant="small">Colour</AppText>
        {errors.colour ? <AppText variant="small" color="alert">{errors.colour}</AppText> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {Object.entries(categoryColors).map(([name, value]) => (
            <Choice key={name} label={name} chosen={values.colour === name}
              onPress={() => onChange({ ...values, colour: name })}>
              <View style={{ width: 24, height: 24, borderRadius: theme.radius.pill, backgroundColor: value }} />
            </Choice>
          ))}
        </View>
      </View>
    </>
  );
}
