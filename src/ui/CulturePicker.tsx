import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { labelDate, MEDIUM_LABEL } from '@/domain/cultureCode';
import { listStrains, strainTree } from '@/lib/api';
import { useData } from '@/lib/useData';

import { Button, Choices, ErrorText, Muted, useStyles } from './components';
import { Icon } from './Icon';
import { family, font, radius, space } from './theme';
import { useTheme } from './ThemeProvider';

/**
 * Pick cultures to label: a strain, then a generation (or all), then tick
 * cultures. Only active ones are listed; those already chosen are marked.
 */
export function CulturePicker({ chosen, onAdd }: { chosen: string[]; onAdd: (ids: string[]) => void }) {
  const s = useStyles();
  const { c } = useTheme();
  const strains = useData(() => listStrains());
  const [strainId, setStrainId] = useState('');
  const tree = useData(() => (strainId ? strainTree(strainId) : Promise.resolve([])), strainId);
  const [gen, setGen] = useState('all');
  const [ticked, setTicked] = useState<string[]>([]);

  const active = useMemo(() => (tree.data ?? []).filter((r) => r.status === 'active'), [tree.data]);
  const gens = [...new Set(active.map((r) => r.generation))].sort((a, b) => a - b);
  const shown = active.filter((r) => gen === 'all' || r.generation === Number(gen));
  const toggle = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  function pickStrain(id: string) {
    setStrainId(id);
    setGen('all');
    setTicked([]);
  }

  return (
    <View style={{ gap: space.sm }}>
      <ErrorText onRetry={() => void strains.reload()}>{strains.error}</ErrorText>
      {strains.loading && !strains.data && <Muted>Loading…</Muted>}
      {strains.data?.length === 0 && <Muted>No strains yet.</Muted>}
      {!!strains.data?.length && (
        <Choices label="Strain" value={strainId} onChange={pickStrain} options={strains.data.map((s) => ({ value: s.id, label: s.name }))} />
      )}
      <ErrorText onRetry={() => void tree.reload()}>{strainId ? tree.error : null}</ErrorText>
      {strainId !== '' && tree.data && active.length === 0 && <Muted>No active cultures in this strain.</Muted>}
      {gens.length > 1 && (
        <Choices
          label="Generation"
          value={gen}
          onChange={(g) => {
            setGen(g);
            setTicked([]);
          }}
          options={[{ value: 'all', label: 'All' }, ...gens.map((g) => ({ value: String(g), label: g === 0 ? 'Origins' : `Gen ${g}` }))]}
        />
      )}
      {shown.length > 0 && (
        <>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Muted>{`${shown.length} active`}</Muted>
            <Pressable
              accessibilityRole="button"
              onPress={() => setTicked(ticked.length === shown.length ? [] : shown.map((r) => r.id))}
              hitSlop={8}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm, opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={s.link}>{ticked.length === shown.length ? 'Clear' : 'Select all'}</Text>
            </Pressable>
          </View>
          {shown.map((r) => {
            const on = ticked.includes(r.id);
            const already = chosen.includes(r.id);
            return (
              <Pressable
                key={r.id}
                accessibilityRole="checkbox"
                aria-checked={on}
                accessibilityLabel={r.code}
                onPress={() => toggle(r.id)}
                style={({ pressed }) => [
                  s.card,
                  { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 },
                  on && { borderColor: c.primaryEdge },
                  pressed && { backgroundColor: c.cardAlt },
                ]}
              >
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: radius.sm / 2,
                    borderWidth: 1.5,
                    borderColor: on ? c.primaryEdge : c.borderStrong,
                    backgroundColor: on ? c.primary : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {on && <Icon name="check" size={18} color={c.onPrimary} />}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.codeSmall}>{r.code}</Text>
                  <Text style={{ fontSize: font.small, fontFamily: family.body, color: c.muted }}>
                    {[MEDIUM_LABEL[r.medium], labelDate(r.made_on), r.initials, already ? 'already added' : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              </Pressable>
            );
          })}
          <Button
            title={ticked.length === 1 ? 'Add 1 culture' : `Add ${ticked.length} cultures`}
            variant="secondary"
            icon="plus"
            disabled={!ticked.length}
            onPress={() => {
              onAdd(ticked);
              setTicked([]);
            }}
          />
        </>
      )}
    </View>
  );
}
