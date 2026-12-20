import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMembership } from '@/auth/AuthProvider';
import { MEDIUM_LABEL, normalizeCode, STATUS_LABEL, todayLocal } from '@/domain/cultureCode';
import { NEEDS_WINDOW_DAYS, needsToday } from '@/domain/needs';
import { addDays, backupsDue } from '@/domain/backups';
import type { LookupRow } from '@/domain/types';
import { activeBackups, backupRefreshDays, itemChecks, lookupCode, recentItems, statsRows } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { BackupsDue } from '@/ui/BackupsDue';
import { ErrorText, Muted, useStyles } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { ItemRow } from '@/ui/ItemRow';
import { PendingWork } from '@/ui/PendingWork';
import { GroundWithHyphae, HyphaeThread, HyphaRail, Mushrooms, SoilEdge, type MushroomKind } from '@/ui/soil';
import { SyncPill } from '@/ui/SyncIndicator';
import { family, font, radius, space, statusTone } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

const RAIL_ROW = 66;

function greeting(now = new Date()): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

// Home: find a culture, see what needs you today, and the latest cultures.
export default function Home() {
  const { c } = useTheme();
  const s = useStyles();
  const membership = useMembership();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LookupRow[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const recent = useData(() => recentItems(8));
  const needs = useData(async () => {
    const today = todayLocal();
    const [backups, days, rows] = await Promise.all([activeBackups(), backupRefreshDays(), statsRows(addDays(today, -NEEDS_WINDOW_DAYS), today)]);
    const due = backupsDue(backups, days, today).length;
    const checks = await itemChecks(rows.filter((r) => r.status === 'active').map((r) => r.id));
    return needsToday(due, rows, checks);
  });

  // Search as you type, after a short pause.
  const q = normalizeCode(query);
  useEffect(() => {
    if (!q) return;
    const t = setTimeout(async () => {
      try {
        setSearchError(null);
        setResults(await lookupCode(q));
      } catch (e) {
        setSearchError(errorMessage(e));
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  function openFirstExact() {
    const exact = results?.filter((r) => r.exact) ?? [];
    // Same code can exist in two strains; only jump when it's unambiguous.
    if (exact.length === 1) router.push({ pathname: '/items/[id]', params: { id: exact[0].id } });
  }

  const tiles: { kind: MushroomKind; count: number | undefined; label: string; sub: string; color: string; onPress?: () => void }[] = [
    { kind: 'backups', count: needs.data?.backupsDue, label: 'Backups due', sub: 'listed below', color: c.warn },
    { kind: 'contaminated', count: needs.data?.contaminated, label: 'Contaminated', sub: 'trace the cause', color: c.danger, onPress: () => router.push('/trace') },
    { kind: 'ready', count: needs.data?.ready, label: 'Ready to use', sub: 'fully colonized', color: c.active },
  ];
  const recentRows = recent.data ?? [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.strata[4] }} edges={['top', 'left', 'right']}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, backgroundColor: c.strata[4] }}>
        {/* Topsoil: who and where, find a culture, what needs you */}
        <View style={{ backgroundColor: c.surface, paddingTop: 36, paddingHorizontal: space.lg + 4, paddingBottom: space.sm, gap: space.md }}>
          <HyphaeThread />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.eyebrow} testID="home-lab">
                {membership.accounts?.name ?? 'Your lab'}
              </Text>
              <Text accessibilityRole="header" style={{ fontFamily: family.display, fontSize: 29, lineHeight: 34, color: c.text }}>
                {greeting()}
              </Text>
            </View>
            <SyncPill />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={s.label}>Find a culture</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.bg, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: 56 }}>
              <Icon name="search" size={20} color={c.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={openFirstExact}
                accessibilityLabel="Culture code"
                placeholder="Type a code, e.g. S-2A1"
                placeholderTextColor={c.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="go"
                style={{ flex: 1, minHeight: 54, fontSize: font.body, fontFamily: family.mono, color: c.text }}
              />
            </View>
            <ErrorText>{searchError}</ErrorText>
          </View>

          {q && results !== null ? null : (
            <View style={{ gap: 2 }}>
              <Text accessibilityRole="header" style={s.heading}>
                Needs you today
              </Text>
              <ErrorText onRetry={() => void needs.reload()}>{needs.error}</ErrorText>
              <View style={{ flexDirection: 'row' }}>
                <GroundWithHyphae />
                {tiles.map((t) => {
                  const body = (
                    <>
                      <Mushrooms kind={t.kind} />
                      <Text style={{ fontFamily: family.display, fontSize: 30, lineHeight: 34, color: t.color, marginTop: 16 }}>{t.count ?? '–'}</Text>
                      <Text style={{ fontFamily: family.bodyStrong, fontSize: 14, color: c.text, textAlign: 'center' }}>{t.label}</Text>
                      <Text style={{ fontFamily: family.body, fontSize: 12, color: c.muted }}>{t.sub}</Text>
                    </>
                  );
                  const box = { flex: 1, alignItems: 'center', minHeight: 140, paddingBottom: space.sm } as const;
                  return t.onPress && t.count ? (
                    <Pressable key={t.kind} accessibilityRole="button" accessibilityLabel={`${t.count} ${t.label}`} onPress={t.onPress} style={box}>
                      {body}
                    </Pressable>
                  ) : (
                    <View key={t.kind} style={box} accessible accessibilityLabel={`${t.count ?? 'Loading'} ${t.label}`} testID={`needs-${t.kind}`}>
                      {body}
                    </View>
                  );
                })}
              </View>
              {needs.data && <Muted>{`Contaminated and ready: cultures made in the last ${NEEDS_WINDOW_DAYS} days.`}</Muted>}
            </View>
          )}
        </View>
        <SoilEdge above={c.surface} below={c.strata[0]} />

        {q && results !== null ? (
          /* Search results replace the lists while there's a query, so stale results stay hidden. */
          <View style={{ backgroundColor: c.strata[0], padding: space.lg, gap: space.sm }}>
            {results.length === 0 ? (
              <Muted>No culture with that code.</Muted>
            ) : (
              results.map((r) => (
                <ItemRow key={r.id} id={r.id} code={r.code} strainName={r.strain_name} medium={r.medium} status={r.status} madeOn={r.made_on} initials={r.initials} />
              ))
            )}
          </View>
        ) : (
          <>
            {membership.role === 'viewer' && (
              <View style={{ backgroundColor: c.strata[0], paddingHorizontal: space.lg, paddingBottom: space.sm }}>
                <Muted>You&apos;re a viewer in {membership.accounts?.name ?? 'this lab'}: you can look at everything, but not change it.</Muted>
              </View>
            )}
            <View style={{ backgroundColor: c.strata[0], paddingHorizontal: space.lg, gap: space.md }}>
              <PendingWork />
            </View>

            {/* Recent cultures, linked by a thread of mycelium; a gold thread joins parent and child. */}
            <View style={{ backgroundColor: c.strata[0], flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 64, paddingRight: space.lg, minHeight: 48 }}>
              <Text accessibilityRole="header" style={s.heading}>
                Recent cultures
              </Text>
              <Pressable accessibilityRole="link" onPress={() => router.navigate('/strains')} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={s.link}>All strains</Text>
              </Pressable>
            </View>
            <ErrorText onRetry={() => void recent.reload()}>{recent.error}</ErrorText>
            {recent.loading && !recent.data && (
              <View style={{ backgroundColor: c.strata[0], padding: space.lg }}>
                <Muted>Loading…</Muted>
              </View>
            )}
            {recent.data?.length === 0 && (
              <View style={{ backgroundColor: c.strata[0], padding: space.lg }}>
                <Muted>Nothing yet. Add a strain, then its first spore print or clone.</Muted>
              </View>
            )}
            {recentRows.map((i, idx) => {
              const tone = statusTone(c, i.status);
              const bg = c.strata[Math.min(idx + 1, 4)];
              const prev = c.strata[Math.min(idx, 4)];
              const parentAbove = idx > 0 && recentRows[idx - 1].id === i.parent_id;
              const childBelow = idx < recentRows.length - 1 && recentRows[idx + 1].parent_id === i.id;
              return (
                <View key={i.id} style={{ backgroundColor: bg }}>
                  <SoilEdge above={prev} below={bg} variant={idx + 1} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${i.code}, ${i.strains?.name ?? ''}, ${STATUS_LABEL[i.status]}`}
                    onPress={() => router.push({ pathname: '/items/[id]', params: { id: i.id } })}
                    style={({ pressed }) => ({ minHeight: RAIL_ROW - 12, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: 64, paddingRight: space.lg, backgroundColor: pressed ? c.cardAlt : 'transparent' })}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontFamily: family.monoBold, fontSize: 16, color: c.text }}>{i.code}</Text>
                      <Text style={s.muted} numberOfLines={1}>
                        {[i.strains?.name, MEDIUM_LABEL[i.medium]].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <View style={{ backgroundColor: tone.bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
                      <Text style={{ fontFamily: family.bodyStrong, fontSize: 12, color: tone.fg }}>{STATUS_LABEL[i.status]}</Text>
                    </View>
                  </Pressable>
                  <HyphaRail color={tone.fg} variant={idx} linkUp={parentAbove} linkDown={childBelow} height={RAIL_ROW} />
                </View>
              );
            })}

            <View style={{ backgroundColor: c.strata[4], padding: space.lg, gap: space.md, flexGrow: 1 }}>
              <BackupsDue />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
