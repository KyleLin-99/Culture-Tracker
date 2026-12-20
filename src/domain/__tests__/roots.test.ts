import { describe, expect, it } from '@jest/globals';

import { rootsLayout } from '../roots';
import type { TreeRow } from '../types';

const row = (id: string, parent: string | null, depth: number): TreeRow => ({
  id, parent_id: parent, code: id, kind: 'transfer', medium: 'agar', status: 'active', generation: depth + 3, made_on: '2026-12-01', initials: 'KL', depth,
});

describe('rootsLayout', () => {
  // S → S-2 → S-2A → S-2A1 (here), S-2A1 has a backup; S-2A also has S-2A2.
  const rows = [row('S', null, -3), row('S-2', 'S', -2), row('S-2A', 'S-2', -1), row('S-2A1', 'S-2A', 0), row('S-2A1(1)', 'S-2A1', 1), row('S-2A2', 'S-2A', 0)];
  const out = rootsLayout(rows, 'S-2A1');

  it('keeps the order and indents from the shallowest row', () => {
    expect(out.map((n) => [n.row.id, n.level])).toEqual([['S', 0], ['S-2', 1], ['S-2A', 2], ['S-2A1', 3], ['S-2A1(1)', 4], ['S-2A2', 3]]);
  });

  it('links each row to its parent row', () => {
    expect(out.map((n) => n.parentIndex)).toEqual([null, 0, 1, 2, 3, 2]);
  });

  it('marks the path down to the highlighted culture', () => {
    expect(out.filter((n) => n.onSpine).map((n) => n.row.id)).toEqual(['S', 'S-2', 'S-2A', 'S-2A1']);
  });

  it('works with no highlight, a parent not shown, and no rows', () => {
    expect(rootsLayout([row('X', 'gone', 2)])[0]).toMatchObject({ level: 0, parentIndex: null, onSpine: false });
    expect(rootsLayout([])).toEqual([]);
  });
});
