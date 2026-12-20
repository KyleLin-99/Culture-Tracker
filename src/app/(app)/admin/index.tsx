import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { type AdminOverview, adminOverview, adminSetFlag, adminSetSetting, listFlags } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { Button, Card, ConfirmPanel, ErrorText, Field, LinkRow, Menu, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';
import { space } from '@/ui/theme';

/** Back office home: numbers, app-wide settings, feature flags, and links to the lists. */
export default function Admin() {
  const s = useStyles();
  const overview = useData(adminOverview);
  const flags = useData(listFlags);
  const [newFlag, setNewFlag] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const o = overview.data;
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await Promise.all([overview.reload(), flags.reload()]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const loadError = overview.error ?? flags.error;
  return (
    <Screen>
      <ErrorText onRetry={loadError ? () => void Promise.all([overview.reload(), flags.reload()]) : undefined}>{loadError ?? error}</ErrorText>
      {overview.loading && !o && <Muted>Loading…</Muted>}
      {o && (
        <Card>
          <Text style={s.eyebrow}>The app today</Text>
          <Text style={s.bodyStrong} testID="admin-users">
            {o.users} of {o.max_users} people · {o.labs} labs · {o.waitlist_pending} waiting
          </Text>
          <Muted>
            {Object.entries(o.by_tier)
              .map(([t, n]) => `${t}: ${n}`)
              .join(' · ')}
          </Muted>
        </Card>
      )}

      <Menu>
        <LinkRow icon="people" title="Users" subtitle="Plans and early access" onPress={() => router.push('/admin/users')} />
        <LinkRow icon="account" title="Waitlist" subtitle="People waiting for a place" onPress={() => router.push('/admin/waitlist')} />
        <LinkRow icon="feedback" title="Feedback inbox" subtitle="Messages from people using the app" onPress={() => router.push('/admin/feedback')} />
        <LinkRow icon="note" title="Audit log" subtitle="Every back-office change" onPress={() => router.push('/admin/audit')} />
      </Menu>

      <SectionTitle>App settings</SectionTitle>
      {o && <SettingsForm o={o} busy={busy} run={run} />}

      <SectionTitle>Feature flags</SectionTitle>
      <Muted>On means the feature is live for early-access people; “everyone” opens it to all.</Muted>
      {flags.data?.length === 0 && <Muted>No flags yet.</Muted>}
      {flags.data?.map((f) => (
        <Card key={f.key} style={{ gap: space.sm }}>
          <Text style={s.codeSmall} testID="flag-row">
            {f.key} · {f.enabled ? (f.early_access_only ? 'early access' : 'everyone') : 'off'}
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Button title="Off" variant="secondary" busy={busy} onPress={() => void run(() => adminSetFlag(f.key, false, true))} />
            <Button title="Early access" variant="secondary" busy={busy} onPress={() => void run(() => adminSetFlag(f.key, true, true))} />
            <Button title="Everyone" variant="secondary" busy={busy} onPress={() => void run(() => adminSetFlag(f.key, true, false))} />
          </View>
        </Card>
      ))}
      <Card style={{ gap: space.md }}>
        <Field label="New flag name" value={newFlag} onChangeText={setNewFlag} autoCapitalize="none" placeholder="photo_timeline" />
        <Button
          title="Add flag (off)"
          variant="secondary"
          icon="plus"
          busy={busy}
          disabled={!newFlag.trim()}
          onPress={() => void run(() => adminSetFlag(newFlag.trim(), false, true)).then(() => setNewFlag(''))}
        />
      </Card>
    </Screen>
  );
}

/** Fields start from what the server has; each Save sends just that setting. */
function SettingsForm({ o, busy, run }: { o: AdminOverview; busy: boolean; run: (action: () => Promise<unknown>) => Promise<void> }) {
  const [max, setMax] = useState(String(o.max_users));
  const [minVersion, setMinVersion] = useState(o.min_app_version);
  const [message, setMessage] = useState(o.message);
  // Opening or closing sign-ups affects everyone, so it asks first.
  const [confirmSignups, setConfirmSignups] = useState(false);
  return (
    <View style={{ gap: space.lg }}>
      <Card>
        {confirmSignups ? (
          <ConfirmPanel
            message={
              o.signups_open
                ? 'Close new sign-ups? New people are turned away and offered the waitlist.'
                : 'Open new sign-ups? Anyone can create an account until the app is full.'
            }
            confirmLabel={o.signups_open ? 'Close sign-ups' : 'Open sign-ups'}
            cancelLabel="Cancel"
            busy={busy}
            onConfirm={() => void run(() => adminSetSetting('signups_open', !o.signups_open)).then(() => setConfirmSignups(false))}
            onCancel={() => setConfirmSignups(false)}
          />
        ) : (
          <Button
            title={o.signups_open ? 'New sign-ups are open (tap to close)' : 'New sign-ups are closed (tap to open)'}
            variant="secondary"
            busy={busy}
            onPress={() => setConfirmSignups(true)}
          />
        )}
      </Card>
      <Card style={{ gap: space.md }}>
        <Field label="Most people" value={max} onChangeText={setMax} keyboardType="number-pad" />
        <Button title="Save most people" variant="secondary" busy={busy} onPress={() => void run(() => adminSetSetting('max_users', Number(max)))} />
      </Card>
      <Card style={{ gap: space.md }}>
        <Field label="Oldest app version allowed" value={minVersion} onChangeText={setMinVersion} autoCapitalize="none" placeholder="1.0.0" />
        <Button title="Save oldest version" variant="secondary" busy={busy} onPress={() => void run(() => adminSetSetting('min_app_version', minVersion.trim()))} />
      </Card>
      <Card style={{ gap: space.md }}>
        <Field label="Notice shown to everyone" value={message} onChangeText={setMessage} placeholder="Leave empty for none" />
        <Button title="Save notice" variant="secondary" busy={busy} onPress={() => void run(() => adminSetSetting('maintenance_message', message.trim()))} />
      </Card>
    </View>
  );
}
