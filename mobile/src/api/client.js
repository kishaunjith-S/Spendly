import axios from 'axios';

import { apiUrl } from './address';
import { toApiError } from './errors';

/** Letters, digits and hyphens, as the backend requires. It links app reports to server logs. */
function newRequestId() {
  const random = Math.random().toString(36).slice(2, 12);
  return `app-${Date.now().toString(36)}-${random}`;
}

/** One Axios instance per backend address. Extra options (such as a test adapter) pass through. */
export function createClient(baseURL, options = {}) {
  const client = axios.create({ baseURL, timeout: 10000, ...options });
  client.interceptors.request.use((config) => {
    config.headers['X-Request-Id'] = newRequestId();
    return config;
  });
  client.interceptors.response.use(undefined, (error) => Promise.reject(toApiError(error)));
  return client;
}

export const api = createClient(apiUrl);
