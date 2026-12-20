import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth, useMembership } from '@/auth/AuthProvider';
import { UnsentChangesError } from '@/auth/currentLab';
import { amIAdmin } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { Choices, ConfirmPanel, ErrorText, LinkRow, Menu, Screen, SectionTitle, useStyles } from '@/ui/components';
import { ROLE_LABEL } from '@/ui/roles';
import { SyncSummary } from '@/ui/SyncIndicator';
import { radius, space, type ThemePreference } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

// More: your lab, your account, how the app looks, and signing out.
export default function More() {
  const s = useStyles();
  const { c, preference, setPreference } = useTheme();
  const membership = useMembership();
  const { signOut, memberships } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [unsent, setUnsent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The back-office entry shows only for administrators; offline, it simply stays hidden.
  useEffect(() => {
    amIAdmin().then(setIsAdmin).catch(() => setIsAdmin(false));
  }, []);

  async function doSignOut(confirmed: boolean) {
    setError(null);
    setBusy(true);
    try {
      await signOut(confirmed);
    } catch (e) {
      if (e instanceof UnsentChangesError) setUnsent(e.message);
      else setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: space.lg, gap: space.xs }}>
        <Text style={s.eyebrow}>Signed in to</Text>
        <Text style={s.title} testID="current-lab">
          {membership.accounts?.name}
          <Text style={[s.body, { color: c.muted }]}>{` · ${membership.initials} · ${ROLE_LABEL[membership.role]}`}</Text>
        </Text>
        <SyncSummary />
      </View>

      <SectionTitle>Your lab</SectionTitle>
      <Menu>
        <LinkRow icon="people" title="People" subtitle="Members, roles and invites" onPress={() => router.push('/people')} />
        <LinkRow icon="lab" title={memberships.length > 1 ? 'Switch lab' : 'Labs'} subtitle="Labs you belong to" onPress={() => router.push('/labs')} />
        {membership.role === 'owner' && <LinkRow icon="settings" title="Lab settings" subtitle="Backup refresh ages and more" onPress={() => router.push('/settings')} />}
        {isAdmin && <LinkRow icon="shield" title="Back office" subtitle="Users, waitlist, flags" onPress={() => router.push('/admin')} />}
      </Menu>

      <SectionTitle>You</SectionTitle>
      <Menu>
        <LinkRow icon="account" title="Your account" subtitle="Export your data, delete your account" onPress={() => router.push('/account')} />
        <LinkRow icon="feedback" title="Send feedback" onPress={() => router.push('/feedback')} />
        <LinkRow icon="info" title="About" onPress={() => router.push('/about')} />
      </Menu>

      <SectionTitle>Appearance</SectionTitle>
      <Choices<ThemePreference>
        label="Theme"
        value={preference}
        onChange={setPreference}
        options={[
          { value: 'system', label: 'Match phone' },
          { value: 'dark', label: 'Forest floor' },
          { value: 'light', label: 'Morning' },
        ]}
      />

      <ErrorText>{error}</ErrorText>
      {unsent ? (
        <View style={{ backgroundColor: c.dangerBg, borderRadius: radius.lg, padding: space.lg }}>
          <ConfirmPanel message={unsent} confirmLabel="Sign out anyway" cancelLabel="Stay signed in" busy={busy} onConfirm={() => void doSignOut(true)} onCancel={() => setUnsent(null)} />
        </View>
      ) : (
        <Menu>
          <LinkRow icon="signout" title="Sign out" danger onPress={() => void doSignOut(false)} />
        </Menu>
      )}
    </Screen>
  );
}
