import { View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/** A short message above a form: tone="alert" for problems, "info" for good news. */
export function Notice({ title, detail, tone = 'info' }) {
  const theme = useTheme();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite"
      style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, padding: theme.space.md, gap: theme.space.xs,
        borderLeftWidth: 4, borderLeftColor: tone === 'alert' ? theme.colors.alert : theme.colors.positive }}>
      <AppText variant="strong" color={tone === 'alert' ? 'alert' : 'text'}>{title}</AppText>
      {detail ? <AppText variant="small" color="textMuted">{detail}</AppText> : null}
    </View>
  );
}
