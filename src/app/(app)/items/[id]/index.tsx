import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCanWrite, useMembership } from '@/auth/AuthProvider';
import { labelDate, MAX_CODE_LENGTH, MEDIUM_LABEL, roomLeft, STATUS_LABEL, todayLocal } from '@/domain/cultureCode';
import { daysBefore } from '@/domain/needs';
import type { Item, ItemEvent, ItemStatus, Medium, PhotoAnalysis } from '@/domain/types';
import { addNote, changeNote, createBackups, getItem, itemEvents, itemLineage, photoAnalyses, photoUrls, removePhoto, setItemStatus } from '@/lib/api';
import { useFlag } from '@/lib/flags';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { ActionTile, Button, Card, Choices, ConfirmPanel, ErrorText, Field, LinkRow, LinkText, Loading, Menu, Muted, StatusPill, Stepper, useStyles } from '@/ui/components';
import { GrowthSection } from '@/ui/GrowthSection';
import { Icon, type IconName } from '@/ui/Icon';
import { AddPhoto, AnalysisBlock, PhotoImage } from '@/ui/PhotoSection';
import { RefreshSection } from '@/ui/RefreshSection';
import { SoilEdge } from '@/ui/soil';
import { family, font, radius, space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';
import { TreeList } from '@/ui/TreeList';

type Panel = null | 'backup' | 'contaminated' | 'retire' | 'note' | 'photo';

const BACKUP_MEDIA: { value: Medium; label: string }[] = [
  { value: 'slant', label: 'Slant' },
  { value: 'lc', label: 'Liquid culture' },
  { value: 'agar', label: 'Agar' },
  { value: 'other', label: 'Other' },
];

const RETIRE: ItemStatus[] = ['used', 'archived', 'discarded'];

function eventIcon(e: ItemEvent): IconName {
  if (e.type === 'photo') return 'camera';
  if (e.type === 'note') return 'note';
  if (e.contam_type || e.type.includes('contam')) return 'warning';
  if (e.type.includes('backup')) return 'backups';
  if (e.type.includes('transfer')) return 'transfer';
  return 'root';
}

export default function ItemDetail() {
  const { c } = useTheme();
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account_id } = useMembership();
  const canWrite = useCanWrite();
  const item = useData(() => getItem(id), id);
  const lineage = useData(() => itemLineage(id, 'both'), id);
  const events = useData(() => itemEvents(id), id);
  const photosOn = useFlag('photos');
  const aiOn = useFlag('ai_contamination');
  const savedPhotoIds = (events.data ?? []).filter((e) => e.type === 'photo' && !e.local_uri).map((e) => e.id);
  const analyses = useData<PhotoAnalysis[]>(
    () => (aiOn && savedPhotoIds.length ? photoAnalyses(savedPhotoIds).catch(() => []) : Promise.resolve([])),
    `${aiOn}:${savedPhotoIds.join(',')}`,
  );
  // Saved photos load through short-lived addresses; one still uploading shows from the phone.
  const photoKeys = (events.data ?? []).filter((e) => e.type === 'photo' && e.photo_key && !e.local_uri).map((e) => e.photo_key as string);
  const photoLinks = useData<Record<string, string>>(
    () => (photosOn && photoKeys.length ? photoUrls(photoKeys).catch(() => ({})) : Promise.resolve({})),
    `${photosOn}:${photoKeys.join(',')}`,
  );

  const [panel, setPanel] = useState<Panel>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [retireTo, setRetireTo] = useState<ItemStatus | null>(null);
  const [backupMedium, setBackupMedium] = useState<Medium>('slant');
  const [backupCount, setBackupCount] = useState(1);
  const [newBackups, setNewBackups] = useState<Item[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  // Note being edited (with its draft text) or waiting for "remove?" confirmation.
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const i = item.data;
  const reloadAll = () => Promise.all([item.reload(), lineage.reload(), events.reload()]);

  async function run(action: () => Promise<unknown>, after?: () => void, keepPanel = false) {
    setBusy(true);
    setError(null);
    try {
      await action();
      if (!keepPanel) setPanel(null);
      setText('');
      setEditing(null);
      setRemoving(null);
      setRetireTo(null);
      await reloadAll();
      after?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function open(p: Panel) {
    setError(null);
    setText('');
    setNewBackups(null);
    setBackupCount(1);
    setRetireTo(null);
    setMenuOpen(false);
    setPanel(panel === p ? null : p);
  }

  if (!i) {
    if (item.loading) return <Loading />;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, padding: space.lg }} edges={['bottom', 'left', 'right']}>
        <ErrorText onRetry={() => void item.reload()}>{item.error}</ErrorText>
      </SafeAreaView>
    );
  }

  const room = roomLeft(i.code);
  const active = i.status === 'active';
  const today = todayLocal();
  const age = daysBefore(`${i.made_on}T12:00:00`, today);
  const parent = lineage.data?.find((r) => r.depth === -1) ?? null;
  const photos = (events.data ?? []).filter((e) => e.type === 'photo').slice(0, 3);
  const history = events.data ?? [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.strata[4] }} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: i.code }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, backgroundColor: c.strata[4] }}>
        {/* Topsoil: what goes on the label */}
        <View style={{ backgroundColor: c.surface, padding: space.lg, paddingBottom: space.md, gap: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            {i.strains?.name ? (
              <LinkText title={`‹ ${i.strains.name}`} onPress={() => router.dismissTo({ pathname: '/strains/[id]', params: { id: i.strain_id } })} />
            ) : (
              <View />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="More actions"
              accessibilityState={{ expanded: menuOpen }}
              onPress={() => setMenuOpen(!menuOpen)}
              style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: pressed || menuOpen ? c.cardAlt : c.bg, alignItems: 'center', justifyContent: 'center' })}
            >
              <Icon name={menuOpen ? 'close' : 'more'} color={c.text} strokeWidth={menuOpen ? 2 : 3} />
            </Pressable>
          </View>

          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }}>
              <Text style={{ fontFamily: family.monoBold, fontSize: 40, color: c.text, letterSpacing: -1 }} accessibilityRole="header">
                {i.code}
              </Text>
              <StatusPill status={i.status} label={STATUS_LABEL[i.status]} />
            </View>
            <Text style={s.body}>
              {i.strains?.name} · {labelDate(i.made_on)} · {i.initials}
            </Text>
            <Text style={s.muted}>
              {MEDIUM_LABEL[i.medium]} · day {age} · Gen {i.generation}
              {parent ? ` · from ${parent.code}` : ''}
              {i.media_batches ? ` · ${i.media_batches.code}` : ''}
              {i.media_batches?.sterilization_runs ? ` (${i.media_batches.sterilization_runs.code})` : ''}
              {i.location ? ` · ${i.location}` : ''}
            </Text>
          </View>

          {photosOn && photos.length > 0 && (
            <View style={{ flexDirection: 'row', gap: space.sm }} accessibilityLabel={`${photos.length} latest photos`}>
              {[...photos].reverse().map((p, n, all) => (
                <View key={p.id} style={{ flex: 1, gap: 4, maxWidth: '33%' }}>
                  <View style={{ borderRadius: radius.md, borderWidth: 2, borderColor: n === all.length - 1 ? c.primary : c.border, overflow: 'hidden' }}>
                    <PhotoImage url={p.photo_key ? photoLinks.data?.[p.photo_key] : undefined} localUri={p.local_uri} label={`Photo from ${labelDate(p.occurred_at.slice(0, 10))}`} />
                  </View>
                  <Text style={[s.muted, { textAlign: 'center', fontSize: 12 }]}>{n === all.length - 1 ? 'Latest' : labelDate(p.occurred_at.slice(0, 10))}</Text>
                </View>
              ))}
            </View>
          )}

          {menuOpen && (
            <Menu>
              {active && canWrite && <LinkRow icon="warning" title="Mark contaminated" danger onPress={() => open('contaminated')} />}
              {active && canWrite && <LinkRow icon="archive" title="Retire" subtitle="Used, archived or discarded" onPress={() => open('retire')} />}
              {i.status === 'contaminated' && <LinkRow icon="trace" title="Trace likely cause" onPress={() => router.push('/trace')} />}
              {!canWrite && <Muted>You can look, but not change this lab.</Muted>}
            </Menu>
          )}
        </View>
        <SoilEdge above={c.surface} below={c.strata[0]} />

        {/* Work on it */}
        <View style={{ backgroundColor: c.strata[0], paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md }}>
          {room <= 2 && (
            <View style={{ backgroundColor: c.warnBg, borderRadius: radius.md, padding: space.md }}>
              <Text style={{ color: c.warn, fontSize: font.body, fontFamily: family.body }}>
                {room <= 0
                  ? `This code is at the ${MAX_CODE_LENGTH}-character limit, so it can't be transferred further.`
                  : `${room} character${room === 1 ? '' : 's'} left before the ${MAX_CODE_LENGTH}-character limit.`}
              </Text>
            </View>
          )}

          <RefreshSection item={i} parent={parent} canWrite={canWrite} onChanged={() => void reloadAll()} />
          <ErrorText>{error}</ErrorText>

          {active && canWrite && (
            <Button title="Transfer" icon="transfer" onPress={() => router.push({ pathname: '/items/[id]/transfer', params: { id: i.id } })} disabled={room <= 0} />
          )}
          {i.status === 'contaminated' && <Button title="Trace likely cause" icon="trace" onPress={() => router.push('/trace')} />}
          {!active && canWrite && (
            <Button title="Mark active again" variant="secondary" busy={busy} onPress={() => run(() => setItemStatus(i.id, 'active'))} />
          )}

          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {active && canWrite && <ActionTile label="Backups" icon="backups" accessibilityLabel="Make backups" onPress={() => open('backup')} />}
            {photosOn && canWrite && <ActionTile label="Photo" icon="camera" accessibilityLabel="Add photo" onPress={() => open('photo')} />}
            {canWrite && <ActionTile label="Note" icon="note" accessibilityLabel="Add note" onPress={() => open('note')} />}
            <ActionTile label="Label" icon="label" accessibilityLabel="Print label" onPress={() => router.push({ pathname: '/labels', params: { ids: i.id } })} />
          </View>

          {panel === 'backup' && (
            <Card>
              {newBackups ? (
                <>
                  <Muted>Write these labels:</Muted>
                  {newBackups.map((b) => (
                    <Text key={b.id} style={s.codeSmall}>
                      {b.code}
                    </Text>
                  ))}
                  <Muted>
                    {i.strains?.name} · {labelDate(newBackups[0].made_on)} · {newBackups[0].initials}
                  </Muted>
                  <Button
                    title={newBackups.length === 1 ? 'Print label' : `Print ${newBackups.length} labels`}
                    onPress={() => router.push({ pathname: '/labels', params: { ids: newBackups.map((b) => b.id).join(',') } })}
                  />
                  <Button title="Done" variant="secondary" onPress={() => open(null)} />
                </>
              ) : (
                <>
                  <Stepper label="How many" value={backupCount} onChange={setBackupCount} min={1} max={100} />
                  <Choices<Medium> label="Backup on" value={backupMedium} onChange={setBackupMedium} options={BACKUP_MEDIA} />
                  <Muted>They will be labeled {i.code}(1), {i.code}(2)… continuing from any existing backups.</Muted>
                  <Button
                    title={backupCount === 1 ? 'Create backup' : `Create ${backupCount} backups`}
                    busy={busy}
                    onPress={() => run(async () => setNewBackups(await createBackups({ parentId: i.id, count: backupCount, medium: backupMedium })), undefined, true)}
                  />
                </>
              )}
            </Card>
          )}

          {panel === 'photo' && (
            <Card>
              <AddPhoto
                accountId={account_id}
                itemId={i.id}
                onAdded={() => {
                  setPanel(null);
                  void events.reload();
                }}
              />
            </Card>
          )}

          {panel === 'note' && (
            <Card>
              <Field label="Note" value={text} onChangeText={setText} multiline placeholder="Fast, rhizomorphic growth" />
              <Button title="Save note" busy={busy} disabled={!text.trim()} onPress={() => run(() => addNote(account_id, i.id, text))} />
            </Card>
          )}

          {panel === 'contaminated' && (
            <Card style={{ borderColor: c.danger }}>
              <Field label="Contaminant (optional)" value={text} onChangeText={setText} placeholder="Trich, cobweb, bacteria…" />
              <Muted>This marks {i.code} contaminated. You can mark it active again later.</Muted>
              <Button title="Confirm contaminated" variant="danger" busy={busy} onPress={() => run(() => setItemStatus(i.id, 'contaminated', undefined, text))} />
            </Card>
          )}

          {panel === 'retire' && (
            <Card>
              {retireTo ? (
                <ConfirmPanel
                  message={`Mark ${i.code} as ${STATUS_LABEL[retireTo].toLowerCase()}? It leaves your active cultures.`}
                  confirmLabel={`Mark ${STATUS_LABEL[retireTo].toLowerCase()}`}
                  busy={busy}
                  onConfirm={() => run(() => setItemStatus(i.id, retireTo))}
                  onCancel={() => setRetireTo(null)}
                />
              ) : (
                <>
                  <Muted>What happened to it?</Muted>
                  {RETIRE.map((st) => (
                    <Button key={st} title={STATUS_LABEL[st]} variant="secondary" onPress={() => setRetireTo(st)} />
                  ))}
                </>
              )}
            </Card>
          )}

          {lineage.data && (
            <GrowthSection
              culture={i}
              ancestors={lineage.data.filter((r) => r.depth < 0).sort((a, b) => a.depth - b.depth)}
              canLog={active && canWrite}
              canEdit={canWrite}
            />
          )}
        </View>

        {/* Lineage: roots growing down to this culture */}
        <SoilEdge above={c.strata[0]} below={c.strata[1]} variant={2} />
        <View style={{ backgroundColor: c.strata[1], paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text accessibilityRole="header" style={s.heading}>
              Lineage
            </Text>
            <Text style={s.muted}>roots grow down to this culture</Text>
          </View>
          <ErrorText onRetry={() => void lineage.reload()}>{lineage.error}</ErrorText>
          {lineage.loading && !lineage.data && <Muted>Loading…</Muted>}
          <TreeList rows={lineage.data ?? []} highlightId={i.id} />
        </View>

        {/* History: newest at the surface, older layers deeper down */}
        <View style={{ backgroundColor: c.strata[1], paddingHorizontal: space.lg, paddingBottom: space.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text accessibilityRole="header" style={s.heading}>
            History
          </Text>
          <Text style={s.muted}>newest at the surface</Text>
        </View>
        <ErrorText onRetry={() => void events.reload()}>{events.error}</ErrorText>
        {events.data?.length === 0 && (
          <View style={{ backgroundColor: c.strata[1], padding: space.lg }}>
            <Muted>No events yet.</Muted>
          </View>
        )}
        {history.map((e, n) => {
          const bg = c.strata[Math.min(n + 2, 4)];
          const prev = c.strata[Math.min(n + 1, 4)];
          const days = daysBefore(e.occurred_at, today);
          return (
            <View key={e.id} style={{ backgroundColor: bg }} testID="history-entry">
              <SoilEdge above={prev} below={bg} variant={n} />
              <View style={{ paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.md, gap: space.sm }}>
                <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
                  <Icon name={eventIcon(e)} color={e.type === 'photo' || e.type.includes('transfer') ? c.link : e.contam_type ? c.danger : c.muted} />
                  <View style={{ flex: 1, gap: 2 }}>
                    {editing?.id === e.id ? (
                      <>
                        <Field label="Edit note" value={editing.text} onChangeText={(t) => setEditing({ id: e.id, text: t })} multiline autoFocus />
                        <View style={{ flexDirection: 'row', gap: space.sm }}>
                          <View style={{ flex: 1 }}>
                            <Button title="Save" busy={busy} disabled={!editing.text.trim()} onPress={() => run(() => changeNote(e.id, editing.text))} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Button title="Cancel" variant="secondary" onPress={() => setEditing(null)} />
                          </View>
                        </View>
                      </>
                    ) : e.type === 'photo' ? (
                      <>
                        <PhotoImage url={e.photo_key ? photoLinks.data?.[e.photo_key] : undefined} localUri={e.local_uri} />
                        {e.note && <Text style={s.body}>{e.note}</Text>}
                        {e.local_uri && <Muted>Waiting to upload</Muted>}
                        {aiOn && !e.local_uri && (
                          <AnalysisBlock
                            eventId={e.id}
                            analyses={(analyses.data ?? []).filter((a) => a.event_id === e.id)}
                            canWrite={canWrite}
                            onChanged={() => void analyses.reload()}
                            onConfirmedContaminant={(label) => {
                              // Offer, don't do: opens the usual "Mark contaminated" form with the type filled in.
                              if (active && !panel) {
                                setText(label);
                                setPanel('contaminated');
                              }
                            }}
                          />
                        )}
                      </>
                    ) : (
                      <Text style={s.body}>{e.note ?? e.type}</Text>
                    )}
                    <Text style={s.muted}>
                      {new Date(e.occurred_at).toLocaleString()}
                      {e.contam_type ? ` · ${e.contam_type}` : ''}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: family.mono, fontSize: 12, color: c.muted }} accessibilityLabel={days === 0 ? 'today' : `${days} days ago`}>
                    {days === 0 ? 'today' : `−${days} d`}
                  </Text>
                </View>

                {/* Photos can be removed too. */}
                {canWrite && e.type === 'photo' && removing !== e.id && (
                  <View style={{ paddingLeft: 34 }}>
                    <LinkText
                      title="Remove"
                      onPress={() => {
                        setError(null);
                        setEditing(null);
                        setRemoving(e.id);
                      }}
                    />
                  </View>
                )}

                {/* Only notes can change; transfers, backups and status changes are a fixed record. */}
                {canWrite && e.type === 'note' && editing?.id !== e.id && removing !== e.id && (
                  <View style={{ flexDirection: 'row', gap: space.lg, paddingLeft: 34 }}>
                    <LinkText
                      title="Edit"
                      onPress={() => {
                        setError(null);
                        setRemoving(null);
                        setEditing({ id: e.id, text: e.note ?? '' });
                      }}
                    />
                    <LinkText
                      title="Remove"
                      onPress={() => {
                        setError(null);
                        setEditing(null);
                        setRemoving(e.id);
                      }}
                    />
                  </View>
                )}
                {removing === e.id && (
                  <ConfirmPanel
                    message={e.type === 'photo' ? 'Remove this photo?' : 'Remove this note?'}
                    confirmLabel={e.type === 'photo' ? 'Remove photo' : 'Remove note'}
                    busy={busy}
                    onConfirm={() => run(() => (e.type === 'photo' ? removePhoto(e.id) : changeNote(e.id, null)))}
                    onCancel={() => setRemoving(null)}
                  />
                )}
              </View>
            </View>
          );
        })}
        <View style={{ flexGrow: 1, minHeight: space.xl * 2, backgroundColor: c.strata[4] }} />
      </ScrollView>
    </SafeAreaView>
  );
}
