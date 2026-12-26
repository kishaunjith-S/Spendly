import { ActivityIndicator, View } from 'react-native';

import { apiUrl } from '../api/address';
import { useHealth } from '../api/health';
import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

/** Whether the app can reach the backend, with a way to try again. */
export function ConnectionStatus() {
  const theme = useTheme();
  const { data, error, isFetching, refetch } = useHealth();

  let title;
  let detail;
  let ok = false;
  if (isFetching) {
    title = 'Checking…';
  } else if (data === 'up') {
    ok = true;
    title = 'Connected to Spendly';
    detail = apiUrl;
  } else if (data === 'down') {
    title = "Spendly's server is up, but its database isn't";
    detail = 'Start the database, then try again.';
  } else if (error) {
    title = error.title ?? "Can't reach Spendly";
    detail = `Is the backend running, and is this phone on the same Wi-Fi as ${apiUrl}?`;
  }

  return (
    <Card>
      <View accessibilityLiveRegion="polite" style={{ gap: theme.space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
          {isFetching ? <ActivityIndicator color={theme.colors.textMuted} /> : null}
          <AppText variant="strong" color={ok ? 'positive' : 'text'} style={{ flexShrink: 1 }}>{title}</AppText>
        </View>
        {detail ? <AppText variant="small" color="textMuted">{detail}</AppText> : null}
      </View>
      {!ok && !isFetching ? <Button label="Try again" onPress={() => refetch()} /> : null}
    </Card>
  );
}
