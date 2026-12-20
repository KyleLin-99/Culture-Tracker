import { useState } from 'react';
import { Image, Text, View } from 'react-native';

import { namesContaminant, contaminantLabel, suggestionTitle } from '@/domain/photos';
import type { PhotoAnalysis } from '@/domain/types';
import { addPhoto, analyzePhoto, answerAnalysis } from '@/lib/api';
import { pickPhoto, type PhotoSource } from '@/lib/photos';
import { errorMessage } from '@/lib/supabase';

import { Button, Card, ErrorText, Muted, useStyles } from './components';
import { space } from './theme';
import { useTheme } from './ThemeProvider';

/** Take or choose a photo of a culture; it is saved to the timeline (offline: queued). */
export function AddPhoto({
  accountId,
  itemId,
  onAdded,
}: {
  accountId: string;
  itemId: string;
  onAdded: () => void;
}) {
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(source: PhotoSource) {
    setBusy(true);
    setError(null);
    try {
      const uri = await pickPhoto(source);
      if (uri) {
        await addPhoto(accountId, itemId, uri);
        onAdded();
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      <View style={[styles.row, { gap: space.sm }]}>
        <View style={{ flex: 1 }}>
          <Button title="Take photo" variant="secondary" busy={busy} onPress={() => add('camera')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Choose photo" variant="secondary" busy={busy} onPress={() => add('library')} />
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/**
 * One photo in the history. `url` is a short-lived address for a saved photo; a photo
 * still waiting to upload shows from the phone's own copy (`localUri`).
 */
export function PhotoImage({ url, localUri, label = 'Culture photo' }: { url: string | undefined; localUri: string | null | undefined; label?: string }) {
  const { c } = useTheme();
  const uri = localUri || url;
  if (!uri) return <Muted>Photo (connect to view it)</Muted>;
  return (
    <Image
      accessibilityLabel={label}
      source={{ uri }}
      style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8, backgroundColor: c.cardAlt }}
      resizeMode="cover"
    />
  );
}

/**
 * What Claude suggested about one photo. It only suggests: the grower confirms or
 * rejects, and confirming a contaminant offers (never does) marking the culture.
 */
export function AnalysisBlock({
  eventId,
  analyses,
  canWrite,
  onChanged,
  onConfirmedContaminant,
}: {
  eventId: string;
  analyses: PhotoAnalysis[];
  canWrite: boolean;
  onChanged: () => void;
  /** Called after confirming a suggestion that names a contaminant (a label to prefill). */
  onConfirmedContaminant: (label: string) => void;
}) {
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      {analyses.map((a) => (
        <Card key={a.id}>
          <Muted>Suggestion from Claude</Muted>
          <Text style={styles.body}>{suggestionTitle(a.result.contaminant, a.result.confidence)}</Text>
          {a.result.notes ? <Muted>{a.result.notes}</Muted> : null}
          {a.verdict === null && canWrite && (
            <View style={[styles.row, { gap: space.sm }]}>
              <View style={{ flex: 1 }}>
                <Button
                  title="Confirm"
                  busy={busy}
                  onPress={() =>
                    run(async () => {
                      await answerAnalysis(a.id, 'confirmed');
                      if (namesContaminant(a.result.contaminant)) onConfirmedContaminant(contaminantLabel(a.result.contaminant));
                    })
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Reject" variant="secondary" busy={busy} onPress={() => run(async () => void (await answerAnalysis(a.id, 'rejected')))} />
              </View>
            </View>
          )}
          {a.verdict === null && !canWrite && <Muted>Waiting for someone to confirm or reject it.</Muted>}
          {a.verdict && <Muted>{a.verdict === 'confirmed' ? 'Confirmed' : 'Rejected'}. Only a suggestion; you decide.</Muted>}
        </Card>
      ))}
      {analyses.length === 0 && canWrite && (
        <Button
          title="Check for contamination"
          variant="secondary"
          busy={busy}
          onPress={() => run(async () => void (await analyzePhoto(eventId)))}
        />
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}
