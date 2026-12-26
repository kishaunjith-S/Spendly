import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { Card } from '../src/components/Card';
import { ConnectionStatus } from '../src/components/ConnectionStatus';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextButton } from '../src/components/TextButton';
import { session } from '../src/auth/session';
import { timeZoneLabel } from '../src/auth/timeZones';
import { useSession } from '../src/auth/useSession';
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

function LinkRow({ label, onPress, color = 'text' }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>
      <AppText variant="strong" color={color}>{label}</AppText>
    </Pressable>
  );
}

function Section({ title }) {
  return <AppText variant="label" color="textMuted" accessibilityRole="header">{title}</AppText>;
}

export default function Settings() {
  const { user } = useSession();
  const { changed } = useLocalSearchParams();
  return (
    <Screen edges={[]}>
      {changed ? <Notice title="Password changed. Other phones and browsers are logged out." /> : null}

      <Section title="PROFILE" />
      <Card>
        <AppText variant="strong">{user?.name ?? 'Loading your profile…'}</AppText>
        {user ? <AppText color="textMuted">{user.email}</AppText> : null}
        {user ? <Row label="Time zone" value={timeZoneLabel(user.timeZone)} /> : null}
        <LinkRow label="Edit profile" onPress={() => router.push('/edit-profile')} />
      </Card>

      <Section title="SECURITY" />
      <Card>
        <LinkRow label="Change password" onPress={() => router.push('/change-password')} />
        <LinkRow label="Log out" onPress={() => session.signOut()} />
      </Card>

      <Section title="APP" />
      <Card>
        <Row label="Theme" value="Follows your phone" />
        <Row label="Version" value={Constants.expoConfig?.version ?? 'Unknown'} />
      </Card>
      <Section title="CONNECTION" />
      <ConnectionStatus />

      <TextButton label="Delete account" color="alert" onPress={() => router.push('/delete-account')} />
    </Screen>
  );
}
