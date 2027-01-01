// The banners for entries that haven't synced (states.html): offline with some waiting, which are
// already in the totals; and entries the server refused, which need the person to fix them.
import { View } from 'react-native';

import { Notice } from '../components/Notice';
import { useTheme } from '../theme/useTheme';
import { useOnline } from './useOffline';
import { nounFor, summary } from './view';

const isAre = (n) => (n === 1 ? 'is' : 'are');
const itThey = (n) => (n === 1 ? 'it’s' : 'they’re');

export function SyncBanner({ pending }) {
  const theme = useTheme();
  const online = useOnline();
  const { waiting, attention, kind } = summary(pending);
  const showWaiting = !online && waiting > 0;
  if (!showWaiting && !attention) return null;
  return (
    <View style={{ gap: theme.space.sm }}>
      {showWaiting ? (
        <Notice icon="clock"
          title={`You’re offline. ${waiting} ${nounFor(kind, waiting)} ${isAre(waiting)} waiting to sync, and ${itThey(waiting)} already in your totals.`} />
      ) : null}
      {attention ? (
        <Notice tone="alert" title={`${attention} ${nounFor(kind, attention)} ${attention === 1 ? 'needs' : 'need'} attention.`} />
      ) : null}
    </View>
  );
}
