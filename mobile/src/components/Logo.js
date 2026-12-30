import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

/** The mint S on its navy tile (design/logo/icon.svg) beside the name, as on Welcome. */
export function Logo({ color = 'onHero' }) {
  const theme = useTheme();
  return (
    <View accessibilityRole="header" accessibilityLabel="Spendly" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 36, height: 36, borderRadius: 10, overflow: 'hidden' }}>
        <Svg width={36} height={36} viewBox="0 0 64 64">
          <Rect width={64} height={64} fill="#0E1B3D" />
          <Path d="M45 19H26a6.5 6.5 0 0 0 0 13h12a6.5 6.5 0 0 1 0 13H19" fill="none" stroke={theme.colors.action}
            strokeWidth={7.5} strokeLinecap="round" />
        </Svg>
      </View>
      <AppText variant="title" color={color} style={{ letterSpacing: -0.6 }}>Spendly</AppText>
    </View>
  );
}
