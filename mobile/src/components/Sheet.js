// Bottom sheets (the kit's .sheet): a list to pick from, or a question to confirm.
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import { IconTile } from './ListRow';

export function Sheet({ visible, title, onClose, children }) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose}
        style={{ flex: 1, backgroundColor: 'rgba(14, 27, 61, 0.45)', justifyContent: 'flex-end' }}>
        {/* Presses inside the sheet must not close it. */}
        <Pressable accessible={false} onPress={() => {}}
          style={{ backgroundColor: theme.colors.raised, borderTopLeftRadius: theme.radius.sheet,
            borderTopRightRadius: theme.radius.sheet, padding: theme.space.xl, maxHeight: '80%' }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.control, marginTop: -theme.space.md, marginBottom: theme.space.lg }} />
          <AppText variant="title" accessibilityRole="header" style={{ marginBottom: theme.space.sm }}>{title}</AppText>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** options: [{ value, label, icon?, note? }]. The chosen one is marked and read out as selected. */
export function PickerSheet({ visible, title, options, selected, onPick, onClose }) {
  const theme = useTheme();
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <ScrollView>
        {options.map((option) => {
          const chosen = option.value === selected;
          return (
            <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: chosen }}
              accessibilityLabel={[option.label, option.note].filter(Boolean).join(', ')}
              onPress={() => onPick(option.value)}
              style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: theme.space.md,
                paddingVertical: theme.space.sm, opacity: pressed ? 0.6 : 1 })}>
              {option.icon ? <IconTile name={option.icon} /> : null}
              <View style={{ flex: 1 }}>
                <AppText variant={chosen ? 'strong' : 'body'}>{option.label}</AppText>
                {option.note ? <AppText variant="small" color="textMuted">{option.note}</AppText> : null}
              </View>
              {chosen ? <Icon name="check" color={theme.colors.text} size={20} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

/** A question with the safe choice first, as in the mockups' sheets. */
export function ConfirmSheet({ visible, title, body, confirmLabel, onConfirm, onCancel, busy }) {
  const theme = useTheme();
  return (
    <Sheet visible={visible} title={title} onClose={onCancel}>
      {body ? <AppText>{body}</AppText> : null}
      <View style={{ flexDirection: 'row', gap: theme.space.md, marginTop: theme.space.xl }}>
        <View style={{ flex: 1 }}><Button tone="quiet" label="Cancel" onPress={onCancel} /></View>
        <View style={{ flex: 1 }}><Button tone="danger" label={confirmLabel} onPress={onConfirm} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
