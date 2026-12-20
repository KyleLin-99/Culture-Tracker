import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useMembership } from '@/auth/AuthProvider';
import { setCurrentLab } from '@/lib/api';
import { FlagsProvider } from '@/lib/flags';
import { startSync } from '@/offline/engine';
import { HomeButton } from '@/ui/HomeButton';
import { SyncIndicator } from '@/ui/SyncIndicator';
import { family, space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

// The tabs (Home, Strains, Lab, More) always sit under every other screen, so a
// page opened from a link or a refresh on web still has a way back.
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  const { account_id, initials, role } = useMembership();
  const { c } = useTheme();
  // Set while rendering, so screens below see the right lab on their first load.
  setCurrentLab(account_id);

  // Phones keep a local copy of the lab in sync while signed in (no-op on web).
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    void startSync(account_id, initials, role !== 'viewer').then((s) => {
      if (cancelled) s();
      else stop = s;
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [account_id, initials, role]);

  return (
    <FlagsProvider>
    <Stack
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.text,
        headerTitleStyle: { fontFamily: family.heading },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.bg },
        headerBackTitle: 'Back',
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <SyncIndicator />
            {route.name !== '(tabs)' && <HomeButton />}
          </View>
        ),
      })}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Culture Tracker' }} />
      <Stack.Screen name="strains/[id]" options={{ title: 'Strain' }} />
      <Stack.Screen name="items/[id]/index" options={{ title: 'Culture' }} />
      <Stack.Screen name="items/[id]/transfer" options={{ title: 'Transfer' }} />
      <Stack.Screen name="batches" options={{ title: 'Batches and runs' }} />
      <Stack.Screen name="batch/[id]" options={{ title: 'Batch' }} />
      <Stack.Screen name="run/[id]" options={{ title: 'Run' }} />
      <Stack.Screen name="trace" options={{ title: 'Contamination trace' }} />
      <Stack.Screen name="labels" options={{ title: 'Print labels' }} />
      <Stack.Screen name="people" options={{ title: 'People' }} />
      <Stack.Screen name="labs" options={{ title: 'Labs' }} />
      <Stack.Screen name="stats" options={{ title: 'Stats' }} />
      <Stack.Screen name="settings" options={{ title: 'Lab settings' }} />
      <Stack.Screen name="about" options={{ title: 'About' }} />
      <Stack.Screen name="account" options={{ title: 'Your account' }} />
      <Stack.Screen name="admin/index" options={{ title: 'Back office' }} />
      <Stack.Screen name="admin/users" options={{ title: 'Users' }} />
      <Stack.Screen name="admin/waitlist" options={{ title: 'Waitlist' }} />
      <Stack.Screen name="admin/audit" options={{ title: 'Audit log' }} />
      <Stack.Screen name="admin/feedback" options={{ title: 'Feedback inbox' }} />
      <Stack.Screen name="feedback" options={{ title: 'Send feedback' }} />
      <Stack.Screen name="scan" options={{ title: 'Scan label' }} />
      <Stack.Screen name="recipes/index" options={{ title: 'Recipes' }} />
      <Stack.Screen name="recipes/[id]" options={{ title: 'Recipe' }} />
      <Stack.Screen name="recipes/edit" options={{ title: 'Recipe' }} />
    </Stack>
    </FlagsProvider>
  );
}
