import { router } from 'expo-router';
import { useState } from 'react';
import { Share, Text, View } from 'react-native';

import { useAuth, useMembership } from '@/auth/AuthProvider';
import type { Role } from '@/domain/types';
import { inviteMember, listInvites, listMembers, removeMember, revokeInvite, setMemberRole } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { Button, Card, Choices, ConfirmPanel, ErrorText, LinkText, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { ROLE_LABEL } from '@/ui/roles';
import { family, space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

const ROLE_HINT: Record<Role, string> = {
  owner: 'Everything, including lab settings and people.',
  tech: 'Records work: transfers, notes, checks, batches, recipes.',
  viewer: 'Sees everything, changes nothing.',
};
const ROLES: Role[] = ['owner', 'tech', 'viewer'];

/** Who's in the lab. Owners invite people, change roles and remove them; anyone can leave. */
export default function People() {
  const s = useStyles();
  const { c } = useTheme();
  const me = useMembership();
  const { reloadMembership, session } = useAuth();
  const isOwner = me.role === 'owner';
  const members = useData(() => listMembers(me.account_id), me.account_id);
  const invites = useData(() => (isOwner ? listInvites(me.account_id) : Promise.resolve([])), `${me.account_id}:${isOwner}`);

  const [inviteRole, setInviteRole] = useState<Role>('tech');
  const [newCode, setNewCode] = useState<{ code: string; role: Role } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<Role | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await Promise.all([members.reload(), invites.reload()]);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function toggleEditing(userId: string, role: Role) {
    if (editing === userId) {
      setEditing(null);
      setPendingRole(null);
    } else {
      setEditing(userId);
      setPendingRole(role);
    }
  }

  const myId = session?.user.id;
  const share = (code: string) =>
    Share.share({
      message: `Join ${me.accounts?.name ?? 'my lab'} on Culture Tracker: sign in, choose "Join a lab", and enter ${code}. The code works once, for 7 days.`,
    }).catch(() => {});
  const loadError = members.error ?? invites.error;

  return (
    <Screen>
      <ErrorText
        onRetry={
          loadError
            ? () => {
                void members.reload();
                void invites.reload();
              }
            : undefined
        }
      >
        {loadError ?? error}
      </ErrorText>

      <SectionTitle>People in {me.accounts?.name ?? 'this lab'}</SectionTitle>
      {members.loading && !members.data && <Muted>Loading…</Muted>}
      <View style={{ gap: space.sm }}>
        {members.data?.map((m) => {
          const isMe = m.user_id === myId;
          const chosen = editing === m.user_id ? pendingRole : null;
          return (
            <View key={m.user_id} testID="member-card">
              <Card style={{ gap: space.md }}>
                <View style={[s.row, { gap: space.md }]}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: isMe ? c.primary : c.cardAlt,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon name="account" size={20} color={isMe ? c.onPrimary : c.link} />
                  </View>
                  <Text style={[s.body, { flex: 1 }]} testID="member-row">
                    <Text style={{ fontFamily: family.bodyStrong }}>{m.initials}</Text> · {ROLE_LABEL[m.role]}
                    {isMe ? ' · you' : ''}
                  </Text>
                </View>

                {isOwner && editing === m.user_id && chosen && (
                  <View style={{ gap: space.sm }}>
                    <Choices<Role>
                      label="Role"
                      value={chosen}
                      onChange={setPendingRole}
                      options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
                    />
                    {chosen === m.role ? (
                      <Muted>{`${ROLE_LABEL[chosen]}: ${ROLE_HINT[chosen]} Pick a different role to change it.`}</Muted>
                    ) : (
                      <ConfirmPanel
                        message={`Make ${isMe ? 'yourself' : m.initials} ${ROLE_LABEL[chosen].toLowerCase()}? ${ROLE_HINT[chosen]}`}
                        confirmLabel="Save role"
                        cancelLabel="Cancel"
                        busy={busy}
                        onConfirm={() =>
                          void run(() => setMemberRole(me.account_id, m.user_id, chosen)).then((ok) => {
                            if (ok) {
                              setEditing(null);
                              setPendingRole(null);
                            }
                          })
                        }
                        onCancel={() => {
                          setEditing(null);
                          setPendingRole(null);
                        }}
                      />
                    )}
                  </View>
                )}

                {confirmRemove === m.user_id ? (
                  <ConfirmPanel
                    message={
                      isMe
                        ? 'Leave this lab? You will need a new invite to come back.'
                        : `Remove ${m.initials}? What they recorded stays, with their initials.`
                    }
                    confirmLabel={isMe ? 'Leave lab' : 'Remove'}
                    cancelLabel="Cancel"
                    busy={busy}
                    onConfirm={() =>
                      void run(() => removeMember(me.account_id, m.user_id)).then(async (ok) => {
                        if (ok && isMe) {
                          await reloadMembership();
                          router.dismissTo('/');
                        }
                        setConfirmRemove(null);
                      })
                    }
                    onCancel={() => setConfirmRemove(null)}
                  />
                ) : (
                  (isOwner || isMe) && (
                    <View style={[s.row, { gap: space.xl }]}>
                      {isOwner && <LinkText title="Change role" onPress={() => toggleEditing(m.user_id, m.role)} />}
                      <LinkText title={isMe ? 'Leave' : 'Remove'} onPress={() => setConfirmRemove(m.user_id)} />
                    </View>
                  )
                )}
              </Card>
            </View>
          );
        })}
      </View>

      {isOwner && (
        <>
          <SectionTitle>Invite someone</SectionTitle>
          <Card style={{ gap: space.md }}>
            <Choices<Role> label="As" value={inviteRole} onChange={setInviteRole} options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
            <Muted>{ROLE_HINT[inviteRole]}</Muted>
            <Button
              title="Make invite code"
              busy={busy}
              onPress={() => void run(async () => setNewCode({ ...(await inviteMember(me.account_id, inviteRole)), role: inviteRole }))}
            />
          </Card>
          {newCode && (
            <Card style={{ gap: space.md, borderColor: c.primaryEdge }}>
              <Muted>Send this code ({ROLE_LABEL[newCode.role].toLowerCase()}). It works once, for 7 days, and won&apos;t be shown again:</Muted>
              <Text style={[s.code, { color: c.link }]} selectable testID="invite-code">
                {newCode.code}
              </Text>
              <Button title="Share code" variant="secondary" icon="share" onPress={() => share(newCode.code)} />
            </Card>
          )}

          {!!invites.data?.length && (
            <>
              <SectionTitle>Unused invites</SectionTitle>
              <View style={{ gap: space.sm }}>
                {invites.data.map((i) => (
                  <Card key={i.id} style={{ gap: space.sm }}>
                    <Text style={s.body} testID="invite-row">
                      {ROLE_LABEL[i.role]} · expires {new Date(i.expires_at).toLocaleDateString()}
                    </Text>
                    {confirmRevoke === i.id ? (
                      <ConfirmPanel
                        message="Cancel this invite? Its code will stop working."
                        confirmLabel="Cancel invite"
                        busy={busy}
                        onConfirm={() => void run(() => revokeInvite(i.id)).then(() => setConfirmRevoke(null))}
                        onCancel={() => setConfirmRevoke(null)}
                      />
                    ) : (
                      <LinkText title="Cancel invite" onPress={() => setConfirmRevoke(i.id)} />
                    )}
                  </Card>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </Screen>
  );
}
