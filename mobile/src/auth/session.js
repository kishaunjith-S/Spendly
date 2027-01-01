// Who is logged in. The refresh token lives only in SecureStore (the Android Keystore); the
// access token only in memory. Screens read the state through useSession().
import * as SecureStore from './tokenStore';

import { publicApi } from '../api/client';

export const REFRESH_KEY = 'spendly.refreshToken';
// Who logged in last on this phone. The queue of entries waiting to upload is kept per person, so
// it must be known even when the app opens in flight mode and the profile can't load.
export const USER_KEY = 'spendly.userId';

// needsSetup: just registered on this phone, so the starting balances screen comes first.
// userId: known as soon as the person is logged in, even offline, unlike the full profile.
const INITIAL = { status: 'loading', user: null, userId: null, needsSetup: false };
let state = INITIAL;
let accessToken = null;
let refreshing = null;
const listeners = new Set();

function setState(next) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

/** The server rejected the login itself, as opposed to the network failing. */
const isRejected = (error) => error?.kind === 'problem' && error.status === 401;

async function forget() {
  accessToken = null;
  await SecureStore.deleteItemAsync(REFRESH_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
  setState({ status: 'signedOut', user: null, userId: null, needsSetup: false });
}

/** Swaps the stored refresh token for new tokens. Calls made together share one request. */
function refreshAccess() {
  if (!refreshing) {
    refreshing = (async () => {
      const stored = await SecureStore.getItemAsync(REFRESH_KEY);
      if (!stored) throw { kind: 'problem', status: 401, code: 'unauthenticated' };
      try {
        const { data } = await publicApi.post('/api/v1/auth/refresh', { refreshToken: stored });
        await SecureStore.setItemAsync(REFRESH_KEY, data.refreshToken);
        accessToken = data.accessToken;
      } catch (error) {
        if (isRejected(error)) await forget();
        throw error;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function loadProfile() {
  // Imported here to avoid a loop: authed.js imports this file.
  const { authedApi } = require('../api/authed');
  try {
    const { data } = await authedApi.get('/api/v1/me');
    await SecureStore.setItemAsync(USER_KEY, data.id);
    setState({ user: data, userId: data.id });
  } catch {
    // Offline: the profile loads next time. Staying logged in matters more.
  }
}

export const session = {
  getState: () => state,
  getAccessToken: () => accessToken,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  refreshAccess,

  /** On app open: log straight in with a stored token. Never log out because of the network. */
  async restore() {
    const stored = await SecureStore.getItemAsync(REFRESH_KEY);
    if (!stored) return setState({ status: 'signedOut', user: null });
    const userId = await SecureStore.getItemAsync(USER_KEY);
    if (userId) setState({ userId });
    try {
      await refreshAccess();
    } catch (error) {
      if (isRejected(error)) return undefined; // forget() already ran
      return setState({ status: 'signedIn' }); // offline: keep the login and try later
    }
    setState({ status: 'signedIn' });
    return loadProfile();
  },

  /** After registering or logging in. */
  async signIn({ accessToken: access, refreshToken, user }, { isNew = false } = {}) {
    await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
    await SecureStore.setItemAsync(USER_KEY, user.id);
    accessToken = access;
    setState({ status: 'signedIn', user, userId: user.id, needsSetup: isNew });
  },

  /** After the starting balances screen, whether filled in or skipped. */
  finishSetup() {
    setState({ needsSetup: false });
  },

  /** After a password change, which ends every other login. */
  async replaceTokens({ accessToken: access, refreshToken }) {
    await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
    accessToken = access;
  },

  setUser(user) {
    setState({ user, userId: user.id });
  },

  /** Forgets the login here, and asks the server to end it if there's a connection. */
  async signOut() {
    const stored = await SecureStore.getItemAsync(REFRESH_KEY);
    await forget();
    if (stored) publicApi.post('/api/v1/auth/logout', { refreshToken: stored }).catch(() => {});
  },

  /** Forgets the login without telling the server, such as after deleting the account. */
  forget,

  /** Tests only. */
  __reset() {
    state = INITIAL;
    accessToken = null;
    refreshing = null;
  },
};
