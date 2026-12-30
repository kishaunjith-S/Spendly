import { View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Icon } from './Icon';

/**
 * The kit's banner (.banner): grey box with an icon. tone="alert" turns it red for problems.
 * children go under the text, such as a "Send it again" link.
 */
export function Notice({ title, detail, tone = 'info', icon, children }) {
  const theme = useTheme();
  const color = tone === 'alert' ? 'alert' : 'text';
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, backgroundColor: theme.colors.surface,
        borderRadius: theme.radius.md, paddingVertical: theme.space.md, paddingHorizontal: theme.space.lg }}>
      <Icon name={icon ?? (tone === 'alert' ? 'alert' : 'info')} color={theme.colors[color]} size={22} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText color={color}>{title}</AppText>
        {detail ? <AppText variant="small" color={tone === 'alert' ? 'alert' : 'textMuted'}>{detail}</AppText> : null}
        {children}
      </View>
    </View>
  );
}
