import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { buildTheme } from './theme';

/** The theme for the phone's current light or dark setting. Updates when the setting changes. */
export function useTheme() {
  const scheme = useColorScheme();
  return useMemo(() => buildTheme(scheme), [scheme]);
}
