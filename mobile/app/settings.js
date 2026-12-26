import Constants from 'expo-constants';
import { View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { Card } from '../src/components/Card';
import { ConnectionStatus } from '../src/components/ConnectionStatus';
import { Screen } from '../src/components/Screen';
import { useTheme } from '../src/theme/useTheme';

function Row({ label, value }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: theme.space.sm }}>
      <AppText>{label}</AppText>
      <AppText color="textMuted">{value}</AppText>
    </View>
  );
}

export default function Settings() {
  return (
    <Screen edges={[]}>
      <Card>
        <Row label="Theme" value="Follows your phone" />
        <Row label="Version" value={Constants.expoConfig?.version ?? 'Unknown'} />
      </Card>
      <AppText variant="label" color="textMuted" accessibilityRole="header">CONNECTION</AppText>
      <ConnectionStatus />
    </Screen>
  );
}
