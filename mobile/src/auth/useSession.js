import { useSyncExternalStore } from 'react';

import { session } from './session';

/** { status: 'loading' | 'signedIn' | 'signedOut', user } — re-renders when it changes. */
export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getState);
}
