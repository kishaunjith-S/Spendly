// Shared test setup for a person who is already logged in.
import * as SecureStore from 'expo-secure-store';

import { REFRESH_KEY } from '../src/auth/session';
import http from './mockHttp';

export const PROFILE = { id: 'u1', name: 'Meera', email: 'meera@example.test', timeZone: 'Asia/Kolkata', emailVerified: true };

/** A stored login that the server accepts, then answers /me with the profile. */
export async function loggedIn(profile = PROFILE) {
  await SecureStore.setItemAsync(REFRESH_KEY, 'stored-refresh');
  http.post.mockImplementation(async (url) => {
    if (url === '/api/v1/auth/refresh') return { data: { accessToken: 'access-1', refreshToken: 'refresh-2', expiresIn: 900 } };
    throw new Error(`Unexpected POST ${url}`);
  });
  for (const method of ['patch', 'put', 'delete']) {
    http[method].mockImplementation(async (url) => {
      throw new Error(`Unexpected ${method.toUpperCase()} ${url}`);
    });
  }
  http.get.mockImplementation(async (url) => {
    if (url === '/api/v1/me') return { data: profile };
    if (url === '/api/v1/health') return { data: { status: 'UP' } };
    if (url === '/api/v1/accounts') return { data: { accounts: [], total: '0.00', cardDues: '0.00' } };
    throw new Error(`Unexpected GET ${url}`);
  });
}
