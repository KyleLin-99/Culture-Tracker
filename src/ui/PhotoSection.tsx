import { useState } from 'react';
import { Image, View } from 'react-native';

import { addPhoto } from '@/lib/api';
import { pickPhoto, type PhotoSource } from '@/lib/photos';
import { errorMessage } from '@/lib/supabase';

import { Button, ErrorText, Muted, styles } from './components';
import { colors, space } from './theme';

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
export function PhotoImage({ url, localUri }: { url: string | undefined; localUri: string | null | undefined }) {
  const uri = localUri || url;
  if (!uri) return <Muted>Photo (connect to view it)</Muted>;
  return (
    <Image
      accessibilityLabel="Culture photo"
      source={{ uri }}
      style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 8, backgroundColor: colors.border }}
      resizeMode="cover"
    />
  );
}
