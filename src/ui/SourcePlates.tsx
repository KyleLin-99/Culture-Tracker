import { Pressable, Text, View } from 'react-native';

import { todayLocal } from '@/domain/cultureCode';
import { sourceVsRest, sourceWindow, type StatsRow } from '@/domain/stats';
import type { ItemWithRefs } from '@/domain/types';
import { statsRows } from '@/lib/api';
import { useData } from '@/lib/useData';

import { Card, ErrorText, Muted, SectionTitle, useStyles } from './components';
import { Icon, type IconName } from './Icon';
import { ItemRow } from './ItemRow';
import { space, TAP } from './theme';
import { useTheme } from './ThemeProvider';

const pct = (r: number) => `${Math.round(r * 100)}%`;

/**
 * A batch or run in a list (inside a Menu): its code in mono, a line about it, a chevron.
 * Like LinkRow, but the title is a code written on jars and sleeves.
 */
export function RecordRow({ code, summary, icon, onPress }: { code: string; summary: string; icon: IconName; onPress: () => void }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={summary ? `${code}, ${summary}` : code}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: TAP + 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        backgroundColor: pressed ? c.cardAlt : 'transparent',
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={c.link} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.codeSmall}>{code}</Text>
        {summary ? <Text style={s.muted}>{summary}</Text> : null}
      </View>
      <Icon name="chevron" size={18} color={c.muted} />
    </Pressable>
  );
}

/**
 * Contamination for plates from one batch or run next to the rest of the lab
 * (same dates), then every culture made from it.
 */
export function SourcePlates({
  madeOn,
  items,
  pick,
  emptyText = 'None yet. Pick this batch when you transfer onto it.',
}: {
  madeOn: string;
  items: ItemWithRefs[] | null;
  /** Which stats rows came from this source. */
  pick: (r: StatsRow) => boolean;
  /** Shown when nothing has been made from it yet. */
  emptyText?: string;
}) {
  const s = useStyles();
  const window = sourceWindow(madeOn, todayLocal());
  const rows = useData(() => statsRows(window.from, window.to), `${window.from}:${window.to}`);
  const cmp = rows.data ? sourceVsRest(rows.data, pick) : null;

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <SectionTitle>Contamination</SectionTitle>
        <ErrorText onRetry={() => void rows.reload()}>{rows.error}</ErrorText>
        {rows.loading && !rows.data && <Muted>Loading…</Muted>}
        {cmp && (
          <Card>
            {cmp.source.total === 0 ? (
              <Muted>No plates from this yet, or none scored (clean plates that were discarded don&apos;t count).</Muted>
            ) : (
              <>
                <Text style={s.title}>
                  {pct(cmp.source.rate)} · {cmp.source.contaminated} of {cmp.source.total} plates
                </Text>
                <Muted>
                  {cmp.rest.total
                    ? `Rest of the lab, same dates: ${pct(cmp.rest.rate)} · ${cmp.rest.contaminated} of ${cmp.rest.total}`
                    : 'No other plates in the lab over the same dates to compare with.'}
                </Muted>
                {cmp.source.total < 10 && <Muted>Few plates so far, so treat the rate as a rough guide.</Muted>}
              </>
            )}
          </Card>
        )}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionTitle>{`Cultures made from it${items ? ` (${items.length})` : ''}`}</SectionTitle>
        {items === null && <Muted>Loading…</Muted>}
        {items?.length === 0 && <Muted>{emptyText}</Muted>}
        {items?.map((i) => (
          <ItemRow
            key={i.id}
            id={i.id}
            code={i.code}
            strainName={i.strains?.name}
            medium={i.medium}
            status={i.status}
            madeOn={i.made_on}
            initials={i.initials}
          />
        ))}
      </View>
    </View>
  );
}
