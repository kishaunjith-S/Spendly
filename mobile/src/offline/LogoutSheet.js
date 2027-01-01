// "2 expenses haven’t synced" (states.html): logging out with entries waiting. The safe choice,
// Sync now, is the main button; Log out anyway keeps them on this phone for the next login here.
import { useState } from 'react';
import { View } from 'react-native';

import { session } from '../auth/session';
import { useSession } from '../auth/useSession';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';
import { useTheme } from '../theme/useTheme';
import { queue } from './queue';
import { sync } from './sync';
import { nounFor, pendingEntries, summary } from './view';

const waitingNow = (pending) => {
  const { waiting, attention, kind } = summary(pending);
  return { count: waiting + attention, kind };
};

export function LogoutSheet({ visible, pending, onClose }) {
  const theme = useTheme();
  const { userId } = useSession();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const { count, kind } = waitingNow(pending);
  const one = count === 1;

  const syncNow = async () => {
    setBusy(true);
    setNote(null);
    try {
      await queue.retryNow(userId);
      await sync.run(userId);
      const left = waitingNow(pendingEntries(await queue.list(userId)));
      if (!left.count) return session.signOut();
      setNote(`Still ${left.count} ${nounFor(left.kind, left.count)} to sync. Check your connection and try again.`);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const close = () => {
    setNote(null);
    onClose();
  };

  return (
    <Sheet visible={visible} title={`${count} ${nounFor(kind, count)} ${one ? 'hasn’t' : 'haven’t'} synced`} onClose={close}>
      <View style={{ gap: theme.space.lg }}>
        <AppText>
          {one ? 'If you log out now, it stays on this phone and syncs the next time you log in here.'
            : 'If you log out now, they stay on this phone and sync the next time you log in here.'}
        </AppText>
        {note ? <AppText color="alert" accessibilityLiveRegion="polite">{note}</AppText> : null}
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <View style={{ flex: 1 }}>
            <Button tone="quiet" label="Log out anyway" disabled={busy} onPress={() => session.signOut()} />
          </View>
          <View style={{ flex: 1 }}><Button label="Sync now" busy={busy} onPress={() => { syncNow(); }} /></View>
        </View>
      </View>
    </Sheet>
  );
}
