import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useAccounts } from '../src/api/accounts';
import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { ConnectionStatus } from '../src/components/ConnectionStatus';
import { List, ListRow } from '../src/components/ListRow';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextButton } from '../src/components/TextButton';
import { session } from '../src/auth/session';
import { timeZoneLabel } from '../src/auth/timeZones';
import { useSession } from '../src/auth/useSession';

// Settings as in the mockup: you, then your money, then your login, with Log out and Delete at the foot.
// Rows for things not built yet (categories, export, privacy policy, help) arrive with those phases.
export default function Settings() {
  const { user } = useSession();
  const { changed } = useLocalSearchParams();
  const accounts = useAccounts();
  const openCount = accounts.data?.accounts.length;

  return (
    <Screen back>
      <Heading>Settings</Heading>
      {changed ? <Notice title="Password changed. Other phones and browsers are logged out." /> : null}

      <List>
        <ListRow icon="person" title={user?.name ?? 'Loading your profile…'} note={user?.email}
          label={user ? `${user.name}, ${user.email}. Edit profile` : 'Edit profile'} onPress={() => router.push('/edit-profile')} />
      </List>

      <List>
        <ListRow title="Accounts" value={openCount === undefined ? null : String(openCount)} onPress={() => router.push('/accounts')} />
        <ListRow title="Categories" onPress={() => router.push('/categories')} />
        {user ? <ListRow title="Time zone" value={timeZoneLabel(user.timeZone)} onPress={() => router.push('/edit-profile')} /> : null}
        <ListRow title="Theme" value="Device" arrow={false} label="Theme: follows your phone" />
      </List>

      <List>
        <ListRow title="Change password" onPress={() => router.push('/change-password')} />
      </List>

      <View style={{ gap: 6 }}>
        <ConnectionStatus />
        <AppText variant="small" color="textMuted">{`Version ${Constants.expoConfig?.version ?? 'unknown'}`}</AppText>
      </View>

      <Bottom>
        <Button tone="quiet" label="Log out" onPress={() => session.signOut()} />
        <TextButton label="Delete my account" color="alert" onPress={() => router.push('/delete-account')} />
      </Bottom>
    </Screen>
  );
}
