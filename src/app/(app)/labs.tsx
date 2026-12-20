import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth, useMembership } from '@/auth/AuthProvider';
import { createAccount } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { Button, Card, ErrorText, Field, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { JoinLabForm } from '@/ui/JoinLabForm';
import { space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

import { ROLE_LABEL } from '@/ui/roles';

/** Your labs: switch between them, join another with a code, or start a new one. */
export default function Labs() {
  const s = useStyles();
  const { c } = useTheme();
  const current = useMembership();
  const { memberships, switchLab, reloadMembership } = useAuth();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go(accountId: string) {
    setError(null);
    try {
      await switchLab(accountId);
      router.dismissTo('/');
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function create() {
    if (!name.trim()) return setError('Give the lab a name.');
    setBusy(true);
    setError(null);
    try {
      const id = await createAccount(name.trim(), current.initials);
      await reloadMembership(id);
      router.dismissTo('/');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      <SectionTitle>Your labs</SectionTitle>
      <View style={{ gap: space.sm }}>
        {memberships.map((m) => {
          const here = m.account_id === current.account_id;
          return (
            <Card
              key={m.account_id}
              onPress={here ? undefined : () => void go(m.account_id)}
              style={[{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 }, here && { borderColor: c.primaryEdge }]}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: here ? c.primary : c.cardAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name={here ? 'check' : 'lab'} color={here ? c.onPrimary : c.link} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.heading}>{m.accounts?.name ?? 'Lab'}</Text>
                <Text style={s.muted} testID="lab-row">
                  {ROLE_LABEL[m.role]} · {m.initials}
                  {here ? ' · working in this lab' : ' · tap to switch'}
                </Text>
              </View>
              {!here && <Icon name="chevron" size={18} color={c.muted} />}
            </Card>
          );
        })}
      </View>
      <Muted>On a phone, switching replaces the lab copy kept for offline use.</Muted>

      <SectionTitle>Join a lab</SectionTitle>
      <Card style={{ gap: space.lg }}>
        <JoinLabForm
          onJoined={async (id) => {
            await reloadMembership(id);
            router.dismissTo('/');
          }}
        />
      </Card>

      <SectionTitle>Start another lab</SectionTitle>
      <Card style={{ gap: space.lg }}>
        <Field label="Lab name" value={name} onChangeText={setName} placeholder="Community lab" />
        <Button title="Create lab" variant="secondary" icon="plus" busy={busy} onPress={create} />
      </Card>
    </Screen>
  );
}
