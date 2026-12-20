import { Text, View } from 'react-native';

import { ago, useSyncStatus } from '@/offline/status';

import { Icon } from './Icon';
import { family, font } from './theme';
import { useTheme } from './ThemeProvider';

/** Header badge: says so when the phone is offline or sync is failing; quiet otherwise. */
export function SyncIndicator() {
  const { c } = useTheme();
  const { state } = useSyncStatus();
  if (state !== 'offline' && state !== 'error') return null;
  const offline = state === 'offline';
  return (
    <View accessibilityRole="text" style={{ backgroundColor: offline ? c.warnBg : c.dangerBg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: offline ? c.warn : c.danger, fontSize: font.small, fontFamily: family.bodyStrong }}>{offline ? 'Offline' : 'Sync issue'}</Text>
    </View>
  );
}

/** Home's sprout pill: Synced, Syncing, Offline or Sync issue. Nothing on web (no local copy). */
export function SyncPill() {
  const { c } = useTheme();
  const { state, pending } = useSyncStatus();
  if (state === 'off') return null;
  const tone =
    state === 'error' ? { fg: c.danger, bg: c.dangerBg } : state === 'offline' ? { fg: c.warn, bg: c.warnBg } : { fg: c.active, bg: c.activeBg };
  const text = state === 'error' ? 'Sync issue' : state === 'offline' ? 'Offline' : state === 'syncing' ? 'Syncing' : pending ? `${pending} waiting` : 'Synced';
  return (
    <View testID="sync-pill" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: tone.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
      <Icon name="sprout" size={14} color={tone.fg} />
      <Text style={{ color: tone.fg, fontSize: 13, fontFamily: family.bodyMedium }}>{text}</Text>
    </View>
  );
}

/** One line for the More screen: where the phone's copy stands. Empty on web. */
export function SyncSummary() {
  const { c } = useTheme();
  const { state, lastSyncedAt, message, pending } = useSyncStatus();
  if (state === 'off') return null;
  const waiting = pending ? ` · ${pending} change${pending === 1 ? '' : 's'} waiting to sync` : '';
  const text =
    state === 'syncing' && !lastSyncedAt
      ? 'Copying your lab to this phone…'
      : state === 'syncing'
        ? `Syncing…${waiting}`
        : state === 'offline'
          ? `Offline · showing your lab as of ${ago(lastSyncedAt)}${waiting}`
          : state === 'error'
            ? `Sync issue: ${message ?? 'unknown error'} · last synced ${ago(lastSyncedAt)}${waiting}`
            : `Synced ${ago(lastSyncedAt)} · works offline${waiting}`;
  return <Text style={{ color: state === 'error' ? c.danger : c.muted, fontSize: font.small, fontFamily: family.body }}>{text}</Text>;
}
