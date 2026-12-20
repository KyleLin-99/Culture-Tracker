import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { type AdminUser, adminListUsers, adminSetEarlyAccess, adminSetTier, type Tier } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { Button, Card, Choices, ErrorText, Field, Muted, Screen, useStyles } from '@/ui/components';
import { space } from '@/ui/theme';

const TIERS: { value: Tier; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'paid1', label: 'Paid 1' },
  { value: 'paid2', label: 'Paid 2' },
  { value: 'special', label: 'Special' },
];

/** Everyone with an account: plan, early access, last sign-in and lab counts (never lab records). */
export default function Users() {
  const s = useStyles();
  const [search, setSearch] = useState('');
  // Ask the server once typing pauses, not on every keystroke.
  const [query, setQuery] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const users = useData(() => adminListUsers(query), query);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await users.reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const when = (iso: string | null) => (iso ? iso.slice(0, 10) : 'never');

  return (
    <Screen>
      <Field label="Search by email" value={search} onChangeText={setSearch} autoCapitalize="none" />
      <ErrorText onRetry={users.error ? () => void users.reload() : undefined}>{users.error ?? error}</ErrorText>
      {users.loading && !users.data && <Muted>Loading…</Muted>}
      {users.data?.length === 0 && <Muted>{query ? 'No one matches that email.' : 'No accounts yet.'}</Muted>}
      {users.data?.map((u: AdminUser) => (
        <Card
          key={u.user_id}
          onPress={() => setOpen(open === u.user_id ? null : u.user_id)}
          accessibilityLabel={`${u.email}, ${open === u.user_id ? 'hide' : 'show'} plan and early access`}
        >
          <Text style={s.bodyStrong} testID="user-row">
            {u.email} · {TIERS.find((t) => t.value === u.tier)?.label}
            {u.early_access ? ' · early access' : ''}
            {u.is_admin ? ' · admin' : ''}
          </Text>
          <Muted>
            Joined {when(u.created_at)} · last in {when(u.last_sign_in_at)} · owns {u.labs_owned}, joined {u.labs_joined}
          </Muted>
          {open === u.user_id && (
            <View style={{ gap: space.md, marginTop: space.sm }}>
              <Choices<Tier> label="Plan" value={u.tier} options={TIERS} onChange={(t) => void run(() => adminSetTier(u.user_id, t))} />
              <Button
                title={u.early_access ? 'Remove early access' : 'Give early access'}
                variant="secondary"
                onPress={() => void run(() => adminSetEarlyAccess(u.user_id, !u.early_access))}
              />
            </View>
          )}
        </Card>
      ))}
    </Screen>
  );
}
