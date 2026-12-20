import { Fraunces_500Medium, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { WorkSans_400Regular, WorkSans_500Medium, WorkSans_600SemiBold } from '@expo-google-fonts/work-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { DeletionProvider, useDeletion } from '@/auth/deletion';
import { AppGate } from '@/ui/AppGate';
import { Loading } from '@/ui/components';
import { family } from '@/ui/theme';
import { ThemeProvider, useTheme } from '@/ui/ThemeProvider';

export default function RootLayout() {
  // If a font fails to load the app still opens, in the system font.
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_500Medium,
    Fraunces_700Bold,
    WorkSans_400Regular,
    WorkSans_500Medium,
    WorkSans_600SemiBold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedChrome />
        {fontsLoaded || fontError ? (
          <AuthProvider>
            <AppGate>
              <DeletionProvider>
                <RootStack />
              </DeletionProvider>
            </AppGate>
          </AuthProvider>
        ) : (
          <Loading />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** Status bar and the window behind the app follow the palette. */
function ThemedChrome() {
  const { c } = useTheme();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);
  return <StatusBar style={c.statusBar} />;
}

function RootStack() {
  const { c } = useTheme();
  const { loading: authLoading, session, membership } = useAuth();
  const { loading: deletionLoading, purgeAfter } = useDeletion();
  if (authLoading || deletionLoading) return <Loading />;

  const signedIn = !!session;
  const deleting = signedIn && !!purgeAfter;
  const hasLab = !!membership;

  // Each group is reachable only when its guard is true; otherwise Expo Router
  // redirects to the first screen whose guard passes.
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.text,
        headerTitleStyle: { fontFamily: family.heading },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      {/* Shared lineage links open for anyone, signed in or not. */}
      <Stack.Screen name="shared/[token]" options={{ title: 'Shared lineage' }} />
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ title: 'Sign in', headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={deleting}>
        <Stack.Screen name="deletion-pending" options={{ title: 'Account deletion', headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !deleting && !hasLab}>
        <Stack.Screen name="onboarding" options={{ title: 'Set up your lab' }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !deleting && hasLab}>
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
