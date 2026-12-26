// Where the backend is. The address isn't secret, so it can live in an EXPO_PUBLIC_ variable.
import Constants from 'expo-constants';

const BACKEND_PORT = 8080;

/**
 * EXPO_PUBLIC_API_URL wins. Otherwise, in development, the phone calls the computer that
 * runs Expo (hostUri is that computer's Wi-Fi address and Expo's port), on the backend's port.
 */
export function resolveApiUrl({ envUrl, hostUri } = {}) {
  if (envUrl) return envUrl.replace(/\/+$/, '');
  const host = hostUri?.split(':')[0];
  return `http://${host || 'localhost'}:${BACKEND_PORT}`;
}

export const apiUrl = resolveApiUrl({
  envUrl: process.env.EXPO_PUBLIC_API_URL,
  hostUri: Constants.expoConfig?.hostUri,
});
