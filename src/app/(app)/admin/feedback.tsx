import { useState } from 'react';
import { Text, View } from 'react-native';

import { adminListFeedback, adminSetFeedbackStatus } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { Button, Card, ErrorText, Muted, Screen, StatusPill, useStyles } from '@/ui/components';
import { space } from '@/ui/theme';

/** Feedback inbox: newest first; mark as done once handled. */
export default function FeedbackInbox() {
  const s = useStyles();
  const inbox = useData(() => adminListFeedback());
  const [error, setError] = useState<string | null>(null);

  async function toggle(id: string, status: 'new' | 'done') {
    setError(null);
    try {
      await adminSetFeedbackStatus(id, status === 'new' ? 'done' : 'new');
      await inbox.reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Screen>
      <ErrorText onRetry={inbox.error ? () => void inbox.reload() : undefined}>{inbox.error ?? error}</ErrorText>
      {inbox.loading && !inbox.data && <Muted>Loading…</Muted>}
      {inbox.data?.length === 0 && <Muted>No feedback yet.</Muted>}
      {inbox.data?.map((f) => (
        <Card key={f.id} style={{ gap: space.sm }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.eyebrow}>{f.kind}</Text>
            <StatusPill status={f.status === 'new' ? 'warn' : 'used'} label={f.status === 'new' ? 'New' : 'Done'} />
          </View>
          <Text style={s.body} testID="feedback-row">
            [{f.kind}] {f.message}
          </Text>
          <Muted>
            {f.email ?? 'unknown'} · {f.created_at.slice(0, 10)} · {f.status}
            {f.emailed ? '' : ' · not emailed'}
            {Object.keys(f.diagnostics).length ? ` · ${Object.values(f.diagnostics).join(' · ')}` : ''}
          </Muted>
          <Button title={f.status === 'new' ? 'Mark done' : 'Mark new'} variant="secondary" onPress={() => void toggle(f.id, f.status)} />
        </Card>
      ))}
    </Screen>
  );
}
