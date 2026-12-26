import { View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText, Heading } from './AppText';
import { Icon } from './Icon';
import { Screen } from './Screen';

/** A section that isn't built yet: what it is and what will appear, in the empty-state style. */
export function Placeholder({ title, icon, body }) {
  const theme = useTheme();
  return (
    <Screen>
      <Heading>{title}</Heading>
      <View style={{ alignItems: 'center', gap: theme.space.md, paddingVertical: theme.space.xxxl }}>
        <View style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.pill, padding: theme.space.lg }}>
          <Icon name={icon} color={theme.colors.textMuted} size={32} />
        </View>
        <AppText color="textMuted" style={{ textAlign: 'center' }}>{body}</AppText>
      </View>
    </Screen>
  );
}
