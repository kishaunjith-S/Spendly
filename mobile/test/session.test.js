import * as SecureStore from 'expo-secure-store';

import { REFRESH_KEY, session } from '../src/auth/session';
import { createClient } from '../src/api/client';
import http from './mockHttp';

const TOKENS = { accessToken: 'access-1', refreshToken: 'refresh-2', expiresIn: 900 };
const PROFILE = { id: 'u1', name: 'Meera', email: 'meera@example.test', emailVerified: false };

describe('restoring a login when the app opens', () => {
  it('opens Welcome when nothing is stored', async () => {
    await session.restore();
    expect(session.getState().status).toBe('signedOut');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('logs straight in with a stored token, and stores the replacement', async () => {
    await SecureStore.setItemAsync(REFRESH_KEY, 'stored-refresh');
    http.post.mockResolvedValue({ data: TOKENS });
    http.get.mockResolvedValue({ data: PROFILE });

    await session.restore();

    expect(http.post).toHaveBeenCalledWith('/api/v1/auth/refresh', { refreshToken: 'stored-refresh' });
    expect(session.getState()).toMatchObject({ status: 'signedIn', user: PROFILE });
    expect(session.getAccessToken()).toBe('access-1');
    expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBe('refresh-2');
  });

  it('opens Welcome and forgets the token when the server rejects it', async () => {
    await SecureStore.setItemAsync(REFRESH_KEY, 'old');
    http.post.mockRejectedValue({ kind: 'problem', status: 401, code: 'unauthenticated' });

    await session.restore();

    expect(session.getState().status).toBe('signedOut');
    expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBeNull();
  });

  it('stays logged in without a connection, keeping the token', async () => {
    await SecureStore.setItemAsync(REFRESH_KEY, 'stored-refresh');
    http.post.mockRejectedValue({ kind: 'network', status: null });

    await session.restore();

    expect(session.getState().status).toBe('signedIn');
    expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBe('stored-refresh');
  });
});

describe('logging in and out', () => {
  it('signing in keeps the refresh token only in SecureStore', async () => {
    await session.signIn({ ...TOKENS, user: PROFILE });
    expect(session.getState()).toMatchObject({ status: 'signedIn', user: PROFILE });
    expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBe('refresh-2');
    expect(JSON.stringify(session.getState())).not.toContain('refresh-2');
  });

  it('logging out forgets everything and tells the server', async () => {
    await session.signIn({ ...TOKENS, user: PROFILE });
    http.post.mockResolvedValue({ status: 204 });

    await session.signOut();

    expect(session.getState()).toMatchObject({ status: 'signedOut', user: null });
    expect(session.getAccessToken()).toBeNull();
    expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBeNull();
    expect(http.post).toHaveBeenCalledWith('/api/v1/auth/logout', { refreshToken: 'refresh-2' });
  });

  it('logging out works offline too', async () => {
    await session.signIn({ ...TOKENS, user: PROFILE });
    http.post.mockRejectedValue({ kind: 'network' });
    await session.signOut();
    expect(session.getState().status).toBe('signedOut');
  });
});

describe('refreshing the access token', () => {
  it('several requests failing together share one refresh', async () => {
    await session.signIn({ ...TOKENS, user: PROFILE });
    http.post.mockResolvedValue({ data: { accessToken: 'access-9', refreshToken: 'refresh-9', expiresIn: 900 } });

    await Promise.all([session.refreshAccess(), session.refreshAccess(), session.refreshAccess()]);

    expect(http.post).toHaveBeenCalledTimes(1);
    expect(session.getAccessToken()).toBe('access-9');
  });
});

describe('the logged-in client', () => {
  function fakeBackend(answers) {
    const seen = [];
    const adapter = async (config) => {
      seen.push(config.headers.Authorization);
      const [status, data] = answers.shift();
      const response = { status, data, headers: {}, config };
      if (status < 300) return response;
      throw Object.assign(new Error(String(status)), { isAxiosError: true, config, response });
    };
    return { adapter, seen };
  }

  it('sends the access token', async () => {
    const { adapter, seen } = fakeBackend([[200, {}]]);
    await createClient('http://x', { adapter, auth: { getAccessToken: () => 'a1', refreshAccess: jest.fn() } }).get('/me');
    expect(seen).toEqual(['Bearer a1']);
  });

  it('refreshes once on 401 and repeats the request with the new token', async () => {
    let token = 'old';
    const auth = { getAccessToken: () => token, refreshAccess: jest.fn(async () => { token = 'new'; }) };
    const { adapter, seen } = fakeBackend([[401, { code: 'unauthenticated', title: 'Please log in' }], [200, { ok: true }]]);

    const response = await createClient('http://x', { adapter, auth }).get('/api/v1/me');

    expect(response.data).toEqual({ ok: true });
    expect(auth.refreshAccess).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['Bearer old', 'Bearer new']);
  });

  it('gives up after one refresh', async () => {
    const auth = { getAccessToken: () => 't', refreshAccess: jest.fn(async () => {}) };
    const problem = { code: 'unauthenticated', title: 'Please log in' };
    const { adapter } = fakeBackend([[401, problem], [401, problem]]);

    await expect(createClient('http://x', { adapter, auth }).get('/api/v1/me')).rejects.toMatchObject({ status: 401 });
    expect(auth.refreshAccess).toHaveBeenCalledTimes(1);
  });
});
