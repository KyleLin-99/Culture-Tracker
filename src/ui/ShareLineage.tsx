import { useState } from 'react';
import { Share, Text, View } from 'react-native';

import { createShareLink, listShareLinks, revokeShareLink } from '@/lib/api';
import { shareUrl } from '@/lib/shareUrl';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';

import { Button, Card, ConfirmPanel, ErrorText, LinkText, Muted, SectionTitle, useStyles } from './components';
import { family, space } from './theme';
import { useTheme } from './ThemeProvider';

/**
 * Share a read-only link to this strain's tree (for when a culture changes hands):
 * codes, media, dates and status only; no notes or initials; works for 30 days.
 */
export function ShareLineage({ strainId, strainName, canWrite }: { strainId: string; strainName: string; canWrite: boolean }) {
  const s = useStyles();
  const { c } = useTheme();
  const links = useData(() => listShareLinks(strainId), strainId);
  const [made, setMade] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await links.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const active = links.data ?? [];
  if (!canWrite && !active.length) return null;

  return (
    <View style={{ gap: space.sm }} testID="share-lineage">
      <SectionTitle>Share lineage</SectionTitle>
      <Muted>
        A read-only link to {strainName}&apos;s family tree: codes, media, dates and status. No notes or initials. Works for
        30 days.
      </Muted>
      <ErrorText onRetry={links.error ? () => void links.reload() : undefined}>{links.error ?? error}</ErrorText>
      {canWrite && (
        <Button
          title="Make a link"
          variant="secondary"
          icon="share"
          busy={busy}
          onPress={() => run(async () => setMade(shareUrl((await createShareLink(strainId)).token)))}
        />
      )}
      {made && (
        <Card style={{ gap: space.md, borderColor: c.borderStrong }}>
          <Text style={[s.body, { fontFamily: family.mono, fontSize: 15, color: c.link }]} selectable testID="share-url">
            {made}
          </Text>
          <Button
            title="Share link"
            variant="secondary"
            onPress={() => Share.share({ message: `${strainName} lineage: ${made}` }).catch(() => {})}
          />
        </Card>
      )}
      {active.map((l) => (
        <Card key={l.id} style={{ gap: space.sm }}>
          <Text style={s.body} testID="share-link-row">
            Link made {new Date(l.created_at).toLocaleDateString()} · works until {new Date(l.expires_at).toLocaleDateString()}
          </Text>
          {canWrite &&
            (confirmOff === l.id ? (
              <ConfirmPanel
                message="Turn off this link? Anyone who has it won't be able to open the tree any more."
                confirmLabel="Turn off link"
                busy={busy}
                onConfirm={() => void run(() => revokeShareLink(l.id)).then(() => setConfirmOff(null))}
                onCancel={() => setConfirmOff(null)}
              />
            ) : (
              <LinkText title="Turn off" onPress={() => setConfirmOff(l.id)} />
            ))}
        </Card>
      ))}
    </View>
  );
}
