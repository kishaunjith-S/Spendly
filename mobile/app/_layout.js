// The root of the app: fonts, data loading, the login check, and the page stack.
// Logged-out people only reach the (auth) screens; logged-in people only the rest.
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, useFonts } from '@expo-google-fonts/figtree';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { persistQueryClientRestore, persistQueryClientSave, persistQueryClientSubscribe } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { session } from '../src/auth/session';
import { CACHE_AGE_MS, clearCache, persistOptions } from '../src/offline/persist';
import { useSyncTriggers } from '../src/offline/useOffline';
import { ToastProvider } from '../src/components/Toast';
import { HistoryFiltersProvider } from '../src/transactions/filters';
import { useSession } from '../src/auth/useSession';
import { useTheme } from '../src/theme/useTheme';

SplashScreen.preventAutoHideAsync();

const refused = (error) => error?.response?.status >= 400 && error.response.status < 500;

/** Keeps the queue of waiting entries uploading while someone is logged in. */
function SyncTriggers() {
  useSyncTriggers();
  return null;
}

export default function RootLayout() {
  const theme = useTheme();
  const { status, needsSetup, userId } = useSession();
  const [queryClient] = useState(() => new QueryClient({
    // A refusal (4xx) comes back the same however often it's asked, so show it at once.
    // Kept as long as the offline copy, so a restored copy isn't thrown away early.
    defaultOptions: { queries: { retry: (failures, error) => !refused(error) && failures < 3, gcTime: CACHE_AGE_MS } },
  }));
  const [fontsLoaded, fontError] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold });
  const ready = (fontsLoaded || fontError) && status !== 'loading'; // if fonts fail, carry on with the system font

  useEffect(() => {
    session.restore();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Logging out must not leave one person's cached data on screen for the next.
  useEffect(() => {
    if (status === 'signedOut') {
      queryClient.clear();
      clearCache();
    }
  }, [status, queryClient]);

  // Logged in, the data is also kept on the phone for viewing offline, stamped with who it belongs
  // to: restored first (newer data from the server always wins), then saved as it changes.
  useEffect(() => {
    if (!userId) return undefined;
    const options = { queryClient, ...persistOptions(userId) };
    let stop = null;
    let current = true;
    persistQueryClientRestore(options).catch(() => {}).then(() => {
      if (!current) return;
      stop = persistQueryClientSubscribe(options);
      persistQueryClientSave(options); // what loaded while restoring is saved too, not only later changes
    });
    return () => {
      current = false;
      stop?.();
    };
  }, [userId, queryClient]);

  if (!ready) return null;
  const signedIn = status === 'signedIn';
  const settingUp = signedIn && needsSetup;
  const home = settingUp ? 'starting-balances' : signedIn ? '(tabs)' : '(auth)/welcome';

  return (
    <QueryClientProvider client={queryClient}>
      <SyncTriggers />
      <ToastProvider>
      <HistoryFiltersProvider resetKey={status}>
      <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
      <Stack
        // No bar across the top: as in the mockups, each screen draws its own back chevron and title.
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}
      >
        <Stack.Protected guard={signedIn && !needsSetup} redirectTo={home}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="confirm-email" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="change-password" />
          <Stack.Screen name="delete-account" />
          <Stack.Screen name="accounts" />
          <Stack.Screen name="account-new" />
          <Stack.Screen name="account/[id]" />
          <Stack.Screen name="transaction/[id]" />
          <Stack.Screen name="move-money" />
          <Stack.Screen name="history-filters" />
          <Stack.Screen name="categories" />
          <Stack.Screen name="category-new" />
          <Stack.Screen name="category/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={settingUp} redirectTo={home}>
          <Stack.Screen name="starting-balances" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn} redirectTo={home}>
          <Stack.Screen name="(auth)/welcome" />
          <Stack.Screen name="(auth)/register" />
          <Stack.Screen name="(auth)/login" />
          <Stack.Screen name="(auth)/forgot-password" />
          <Stack.Screen name="(auth)/reset-password" />
        </Stack.Protected>
      </Stack>
      </HistoryFiltersProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
