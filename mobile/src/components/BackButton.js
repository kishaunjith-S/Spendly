import { Pressable } from 'react-native';

import { goBack } from '../navigation';
import { useTheme } from '../theme/useTheme';
import { Icon } from './Icon';

/** The chevron at the top left of a screen (.back). Goes to `fallback` when there's nothing behind. */
export function BackButton({ fallback = '/', color }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => goBack(fallback)}
      style={{ alignSelf: 'flex-start', minWidth: 44, minHeight: 44, marginLeft: -10, padding: 10 }}>
      <Icon name="back" color={color ?? theme.colors.text} />
    </Pressable>
  );
}
