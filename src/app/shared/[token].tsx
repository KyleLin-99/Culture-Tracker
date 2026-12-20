import { Stack, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import type { TreeRow } from '@/domain/types';
import { sharedLineage } from '@/lib/api';
import { useData } from '@/lib/useData';
import { ErrorText, Loading, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { family, font, space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';
import { TreeList } from '@/ui/TreeList';

/** A shared strain lineage: opens signed out, read-only, until the link expires. */
export default function SharedLineagePage() {
  const s = useStyles();
  const { c } = useTheme();
  const { token } = useLocalSearchParams<{ token: string }>();
  const shared = useData(() => sharedLineage(token), token);
  const d = shared.data;
  // TreeList's shape; codes are unique within a strain, so they stand in for ids.
  const rows: TreeRow[] = (d?.tree ?? []).map((r) => ({
    id: r.code, parent_id: r.parent_code, code: r.code, kind: r.kind as TreeRow['kind'], medium: r.medium,
    status: r.status, generation: r.generation, made_on: r.made_on, initials: '', depth: r.depth,
  }));

  if (shared.loading && !d && !shared.error) return <Loading />;

  return (
    <Screen>
      <Stack.Screen options={{ title: d ? `${d.strain.name} lineage` : 'Shared lineage' }} />
      <ErrorText onRetry={() => void shared.reload()}>{shared.error}</ErrorText>
      {d && (
        <>
          <View style={{ gap: space.xs }}>
            <Text style={s.eyebrow}>Shared lineage</Text>
            <Text accessibilityRole="header" style={s.title}>
              {d.strain.name}
            </Text>
            {d.strain.species ? (
              <Text style={{ fontSize: font.body, fontFamily: family.body, fontStyle: 'italic', color: c.muted }}>{d.strain.species}</Text>
            ) : null}
          </View>
          <SectionTitle>Family tree</SectionTitle>
          {rows.length ? <TreeList rows={rows} readOnly /> : <Muted>No cultures yet.</Muted>}
          <View style={[s.row, { alignItems: 'flex-start' }]}>
            <Icon name="info" size={18} color={c.muted} />
            <View style={{ flex: 1 }}>
              <Muted>
                Shared from Culture Tracker. Read-only; this link works until {new Date(d.expires_at).toLocaleDateString()}.
              </Muted>
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}
