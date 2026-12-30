import { router } from 'expo-router';

/** Back to the previous screen, or to `fallback` when the screen was opened directly by a link. */
export function goBack(fallback) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
