import type { TreeRow } from './types';

export type RootNode = {
  row: TreeRow;
  /** Row position, top to bottom. */
  index: number;
  /** Indent level, 0 for the shallowest row shown. */
  level: number;
  /** Row of the parent in this list, or null when it isn't shown. */
  parentIndex: number | null;
  /** On the path from the top of the tree down to the highlighted culture. */
  onSpine: boolean;
};

/**
 * Lays a family tree out as roots: rows stay in the order given (parents before
 * children), each indented by depth, linked to its parent. The path down to the
 * highlighted culture is the "spine", drawn thicker.
 */
export function rootsLayout(rows: TreeRow[], highlightId?: string): RootNode[] {
  if (!rows.length) return [];
  const base = Math.min(...rows.map((r) => r.depth));
  const indexById = new Map(rows.map((r, i) => [r.id, i]));
  const spine = new Set<string>();
  let cur = highlightId ? rows.find((r) => r.id === highlightId) : undefined;
  while (cur) {
    spine.add(cur.id);
    cur = cur.parent_id ? rows.find((r) => r.id === cur!.parent_id) : undefined;
  }
  return rows.map((row, index) => ({
    row,
    index,
    level: row.depth - base,
    parentIndex: row.parent_id != null ? (indexById.get(row.parent_id) ?? null) : null,
    onSpine: spine.has(row.id),
  }));
}
