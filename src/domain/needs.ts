import type { StatsRow } from './stats';
import type { ColonizationCheck } from './types';

export type NeedsToday = { backupsDue: number; contaminated: number; ready: number };

/** How far back Home looks for contaminated and ready cultures. */
export const NEEDS_WINDOW_DAYS = 60;

/**
 * Home's "Needs you today" counts. `rows` are cultures made in the window
 * (stats_rows), `checks` their colonization checks (oldest first).
 * Contaminated: still marked contaminated (not yet discarded).
 * Ready: active, and the latest check says fully colonized.
 */
export function needsToday(backupsDue: number, rows: StatsRow[], checks: ColonizationCheck[]): NeedsToday {
  const latest = new Map<string, ColonizationCheck>();
  for (const c of checks) if (c.percent != null) latest.set(c.item_id, c);
  return {
    backupsDue,
    contaminated: rows.filter((r) => r.status === 'contaminated').length,
    ready: rows.filter((r) => r.status === 'active' && (latest.get(r.id)?.percent ?? 0) >= 100).length,
  };
}

/** Whole days from an event to today (local dates, YYYY-MM-DD), never negative. */
export function daysBefore(occurredAt: string, today: string): number {
  const d = new Date(occurredAt);
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${local}T00:00:00Z`);
  return Math.max(0, Math.round(ms / 86_400_000));
}
