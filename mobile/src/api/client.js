import axios from 'axios';

import { apiUrl } from './address';
import { toApiError } from './errors';

/** Letters, digits and hyphens, as the backend requires. It links app reports to server logs. */
function newRequestId() {
  const random = Math.random().toString(36).slice(2, 12);
  return `app-${Date.now().toString(36)}-${random}`;
}

/**
 * One Axios instance per backend address. With `auth`, requests carry the access token, and a
 * 401 triggers one refresh and one repeat. Other options (such as a test adapter) pass through.
 */
export function createClient(baseURL, { auth, ...options } = {}) {
  const client = axios.create({ baseURL, timeout: 10000, ...options });
  client.interceptors.request.use((config) => {
    config.headers['X-Request-Id'] = newRequestId();
    const token = auth?.getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
  client.interceptors.response.use(undefined, async (error) => {
    const config = error?.config;
    if (auth && error?.response?.status === 401 && config && !config.retriedAfterRefresh) {
      config.retriedAfterRefresh = true;
      try {
        await auth.refreshAccess();
      } catch {
        return Promise.reject(toApiError(error));
      }
      return client(config);
    }
    return Promise.reject(toApiError(error));
  });
  return client;
}

/** For requests that need no login: health, registration, login, reset. */
export const publicApi = createClient(apiUrl);
export const api = publicApi;
