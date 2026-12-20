import { describe, expect, it } from '@jest/globals';

import { daysBefore, needsToday } from '../needs';
import type { StatsRow } from '../stats';
import type { ColonizationCheck } from '../types';

const r = (id: string, status: string): StatsRow => ({
  id, strain_id: 's', strain_name: 'Blue Oyster', kind: 'transfer', medium: 'grain', generation: 3, made_on: '2026-12-01', status,
  contaminated: status === 'contaminated', batch_id: null, batch_code: null, run_id: null, run_code: null, recipe_family: null, recipe_name: null,
});
const check = (item: string, percent: number | null, on: string): ColonizationCheck => ({
  id: `${item}-${on}`, item_id: item, checked_on: on, percent, radius_mm: null, note: null, source: 'manual', created_at: on,
});

describe('needsToday', () => {
  it('counts contaminated cultures and active ones whose latest check is fully colonized', () => {
    const rows = [r('a', 'active'), r('b', 'active'), r('c', 'contaminated'), r('d', 'used'), r('e', 'active')];
    const checks = [
      check('a', 100, '2026-12-10'),
      check('b', 100, '2026-12-08'), check('b', 90, '2026-12-12'), // latest wins: not ready
      check('d', 100, '2026-12-10'), // used: not counted
      check('e', 60, '2026-12-01'), check('e', null, '2026-12-05'), // radius-only check doesn't hide the 60%
    ];
    expect(needsToday(4, rows, checks)).toEqual({ backupsDue: 4, contaminated: 1, ready: 1 });
  });

  it('is all zero for an empty lab', () => {
    expect(needsToday(0, [], [])).toEqual({ backupsDue: 0, contaminated: 0, ready: 0 });
  });
});

describe('daysBefore', () => {
  it('counts whole local days back to the event, never below zero', () => {
    const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();
    expect(daysBefore(at(2026, 12, 19), '2026-12-19')).toBe(0);
    expect(daysBefore(at(2026, 12, 15, 23), '2026-12-19')).toBe(4);
    expect(daysBefore(at(2026, 12, 10, 1), '2026-12-19')).toBe(9);
    expect(daysBefore(at(2026, 12, 20), '2026-12-19')).toBe(0);
  });
});
