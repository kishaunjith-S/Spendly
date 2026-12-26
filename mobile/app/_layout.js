// The root of the app: fonts, data loading, the login check, and the page stack.
// Logged-out people only reach the (auth) screens; logged-in people only the rest.
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, useFonts } from '@expo-google-fonts/figtree';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { session } from '../src/auth/session';
import { useSession } from '../src/auth/useSession';
import { useTheme } from '../src/theme/useTheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const theme = useTheme();
  const { status, needsSetup } = useSession();
  const [queryClient] = useState(() => new QueryClient());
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
    if (status === 'signedOut') queryClient.clear();
  }, [status, queryClient]);

  if (!ready) return null;
  const signedIn = status === 'signedIn';
  const settingUp = signedIn && needsSetup;
  const home = settingUp ? 'starting-balances' : signedIn ? '(tabs)' : '(auth)/welcome';

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.bg },
          headerTintColor: theme.colors.text,
          headerTitleStyle: { fontFamily: theme.text.strong.fontFamily },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.bg },
        }}
      >
        <Stack.Protected guard={signedIn && !needsSetup} redirectTo={home}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="confirm-email" options={{ title: '' }} />
          <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
          <Stack.Screen name="change-password" options={{ title: 'Change password' }} />
          <Stack.Screen name="delete-account" options={{ title: '' }} />
          <Stack.Screen name="accounts" options={{ title: 'Accounts' }} />
          <Stack.Screen name="account-new" options={{ title: '' }} />
          <Stack.Screen name="account/[id]" options={{ title: '' }} />
        </Stack.Protected>
        <Stack.Protected guard={settingUp} redirectTo={home}>
          <Stack.Screen name="starting-balances" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn} redirectTo={home}>
          <Stack.Screen name="(auth)/welcome" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/register" options={{ title: '' }} />
          <Stack.Screen name="(auth)/login" options={{ title: '' }} />
          <Stack.Screen name="(auth)/forgot-password" options={{ title: '' }} />
          <Stack.Screen name="(auth)/reset-password" options={{ title: '' }} />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
