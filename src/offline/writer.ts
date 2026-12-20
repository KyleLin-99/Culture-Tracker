// Changes made on the phone: applied to the local copy straight away (so the
// screen shows them, signal or not) and queued for the server.

import { photoKey } from '@/domain/photos';
import type { Item, Medium } from '@/domain/types';

import { dropQueued, enqueue, type LocalCheck, type LocalEvent, type LocalPhoto, pendingChanges, replaceQueued } from './outbox';
import { planBackups, planOrigin, planTransfers, type PlannedItem } from './planner';
import type { SqlDb } from './sql';

const ITEM_COLS = [
  'id', 'account_id', 'strain_id', 'parent_id', 'kind', 'medium', 'origin_prefix', 'origin_number', 'position',
  'backup_number', 'code', 'generation', 'status', 'location', 'media_batch_id', 'made_on', 'initials', 'notes',
  'aliases', 'refresh_of', 'created_at', 'updated_at', 'local_pending',
] as const;

export type WriterDeps = {
  db: SqlDb;
  newId: () => string;
  /** ISO time now. */
  now: () => string;
  /** The signed-in member's initials, for labels made on this phone. */
  initials: string;
  /** False for viewers: the writer refuses every change. */
  canWrite?: boolean;
};

async function insertPlanned(deps: WriterDeps, items: PlannedItem[]): Promise<void> {
  const at = deps.now();
  for (const p of items) {
    const row: Record<(typeof ITEM_COLS)[number], string | number | null> = {
      id: p.id, account_id: p.account_id, strain_id: p.strain_id, parent_id: p.parent_id, kind: p.kind,
      medium: p.medium, origin_prefix: p.origin_prefix, origin_number: p.origin_number, position: p.position,
      backup_number: p.backup_number, code: p.expected_code, generation: p.generation, status: 'active',
      location: p.location, media_batch_id: p.media_batch_id, made_on: p.made_on, initials: deps.initials,
      notes: p.notes, aliases: '[]', refresh_of: p.refresh_of ?? null, created_at: at, updated_at: at, local_pending: 1,
    };
    await deps.db.run(
      `insert into items (${ITEM_COLS.join(', ')}) values (${ITEM_COLS.map(() => '?').join(', ')})`,
      ITEM_COLS.map((c) => row[c]),
    );
  }
}

async function insertEvent(deps: WriterDeps, accountId: string, e: LocalEvent): Promise<void> {
  await deps.db.run(
    `insert into events (id, account_id, item_id, type, occurred_at, note, contam_type, created_at, updated_at, local_pending)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [e.id, accountId, e.item_id, e.type, e.occurred_at, e.note, e.contam_type, e.occurred_at, e.occurred_at],
  );
}

async function readItems(db: SqlDb, ids: string[]): Promise<Item[]> {
  const rows = await db.all<Item & { position: number | null; backup_number: number | null }>(
    `select * from items where id in (${ids.map(() => '?').join(', ')})`,
    ids,
  );
  const order = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
}

/** "S-2A … S-2C", or the one code. */
const span = (items: PlannedItem[]) =>
  items.length === 1 ? items[0].expected_code : `${items[0].expected_code} … ${items.at(-1)!.expected_code}`;

export function localWriter(deps: WriterDeps) {
  const { db } = deps;

  async function itemsWithEvent(items: PlannedItem[], eventType: 'transferred' | 'backed_up' | null, note: string, summary: string) {
    const at = deps.now();
    const event: LocalEvent | null =
      eventType && items[0].parent_id
        ? { id: deps.newId(), item_id: items[0].parent_id, type: eventType, note, contam_type: null, occurred_at: at }
        : null;
    await db.transaction(async () => {
      await insertPlanned(deps, items);
      if (event) await insertEvent(deps, items[0].account_id, event);
      await enqueue(db, { op: 'items', summary, items, event }, at);
    });
    return { ids: items.map((i) => i.id) };
  }

  const writer = {
    /** Returns the new ids; read them back after a sync attempt for their final codes. */
    async createTransfers(args: { parentId: string; count: number; medium: Medium; madeOn: string; mediaBatchId?: string | null; location?: string | null }) {
      const items = await planTransfers(db, deps.newId, args);
      const parent = await db.first<{ code: string }>('select code from items where id = ?', [args.parentId]);
      // Same wording as create_transfers() on the server.
      const note = `${args.count} × ${args.medium}: ${span(items)}`;
      return itemsWithEvent(items, 'transferred', note, `${args.count} transfer${args.count === 1 ? '' : 's'} from ${parent?.code}: ${span(items)}`);
    },

    async createBackups(args: { parentId: string; count: number; medium: Medium; madeOn: string }) {
      const items = await planBackups(db, deps.newId, args);
      const parent = await db.first<{ code: string }>('select code from items where id = ?', [args.parentId]);
      const note = `${args.count} × ${args.medium} backup: ${span(items)}`;
      return itemsWithEvent(items, 'backed_up', note, `${args.count} backup${args.count === 1 ? '' : 's'} of ${parent?.code}: ${span(items)}`);
    },

    /**
     * Replaces a due backup: a new backup from its parent while the parent is active,
     * else a culture grown from the backup. Same choice as refresh_backup() on the server.
     */
    async refreshBackup(args: { backupId: string; madeOn: string }) {
      const b = await db.first<{ id: string; kind: string; medium: Medium; code: string; parent_id: string | null }>(
        'select id, kind, medium, code, parent_id from items where id = ? and deleted_at is null',
        [args.backupId],
      );
      if (!b) throw new Error('Culture not found');
      if (b.kind !== 'backup') throw new Error('Only a backup can be refreshed');
      const parent = b.parent_id
        ? await db.first<{ status: string }>('select status from items where id = ? and deleted_at is null', [b.parent_id])
        : null;
      const fromParent = parent?.status === 'active';
      const planned = fromParent
        ? await planBackups(db, deps.newId, { parentId: b.parent_id!, count: 1, medium: b.medium, madeOn: args.madeOn })
        : await planTransfers(db, deps.newId, { parentId: b.id, count: 1, medium: b.medium, madeOn: args.madeOn });
      const items = planned.map((p) => ({ ...p, refresh_of: b.id }));
      const code = items[0].expected_code;
      const note = fromParent ? `1 × ${b.medium} backup: ${code} (refresh of ${b.code})` : `1 × ${b.medium}: ${code} (refresh)`;
      return itemsWithEvent(items, fromParent ? 'backed_up' : 'transferred', note, `Refresh of ${b.code}: ${code}`);
    },

    async createOrigin(args: { accountId: string; strainId: string; prefix: string; medium: Medium; madeOn: string; notes?: string }) {
      const item = await planOrigin(db, deps.newId, args);
      return itemsWithEvent([item], null, '', `New origin ${item.expected_code}`);
    },

    async setItemStatus(itemId: string, status: string, note?: string, contamType?: string): Promise<void> {
      const item = await db.first<{ account_id: string; status: string; code: string }>(
        'select account_id, status, code from items where id = ?',
        [itemId],
      );
      if (!item) throw new Error('Item not found');
      const at = deps.now();
      const eventId = deps.newId();
      const text = note?.trim() || `Status: ${status}`;
      await db.transaction(async () => {
        await db.run('update items set status = ?, local_pending = 1 where id = ?', [status, itemId]);
        await insertEvent(deps, item.account_id, {
          id: eventId, item_id: itemId, type: status === 'contaminated' ? 'contaminated' : 'status_changed',
          note: text, contam_type: contamType?.trim() || null, occurred_at: at,
        });
        await enqueue(
          db,
          {
            op: 'status', summary: `${item.code} marked ${status}`, event_id: eventId, item_id: itemId, status,
            note: text, contam_type: contamType?.trim() || null, occurred_at: at, prev_status: item.status,
          },
          at,
        );
      });
    },

    async addNote(accountId: string, itemId: string, note: string): Promise<void> {
      const item = await db.first<{ code: string }>('select code from items where id = ?', [itemId]);
      const at = deps.now();
      const event: LocalEvent = { id: deps.newId(), item_id: itemId, type: 'note', note: note.trim(), contam_type: null, occurred_at: at };
      await db.transaction(async () => {
        await insertEvent(deps, accountId, event);
        await enqueue(db, { op: 'event', summary: `Note on ${item?.code ?? 'a culture'}`, event }, at);
      });
    },

    /** Changes a note's text, or removes it when `text` is null. Other history can't be changed. */
    async changeNote(eventId: string, text: string | null): Promise<void> {
      const e = await db.first<{ type: string; note: string | null; deleted_at: string | null; item_code: string | null }>(
        `select e.type, e.note, e.deleted_at, i.code as item_code
         from events e left join items i on i.id = e.item_id where e.id = ?`,
        [eventId],
      );
      // Same messages as edit_note() on the server.
      if (!e) throw new Error('Note not found');
      if (e.type !== 'note') throw new Error('Only notes can be edited or removed');
      const remove = text === null;
      const clean = text?.trim() ?? null;
      if (!remove && !clean) throw new Error("A note can't be empty");
      if (e.deleted_at) {
        if (remove) return;
        throw new Error('This note was removed');
      }
      const at = deps.now();

      await db.transaction(async () => {
        // Still waiting to be sent? Change (or drop) the queued note instead of queueing an edit.
        const queued = (await pendingChanges(db, 'event')).find(
          (q) => q.change.op === 'event' && q.change.event.id === eventId,
        );
        if (queued && queued.change.op === 'event') {
          if (remove) {
            await dropQueued(db, queued.seq);
            await db.run('delete from events where id = ? and local_pending = 1', [eventId]);
          } else {
            await replaceQueued(db, queued.seq, { ...queued.change, event: { ...queued.change.event, note: clean } });
            await db.run('update events set note = ? where id = ?', [clean, eventId]);
          }
          return;
        }

        await db.run('update events set note = ?, deleted_at = ?, local_pending = 1 where id = ?', [
          remove ? e.note : clean,
          remove ? at : null,
          eventId,
        ]);
        await enqueue(
          db,
          {
            op: 'note',
            summary: `${remove ? 'Removed' : 'Edited'} note on ${e.item_code ?? 'a culture'}`,
            event_id: eventId,
            note: remove ? null : clean,
            remove,
            prev_note: e.note,
            prev_deleted_at: e.deleted_at,
          },
          at,
        );
      });
    },

    /** Logs a colonization check. Same rules as apply_check() on the server. */
    async logCheck(args: { itemId: string; checkedOn: string; percent: number | null; radiusMm: number | null; note?: string }) {
      const item = await db.first<{ account_id: string; code: string; made_on: string }>(
        'select account_id, code, made_on from items where id = ? and deleted_at is null',
        [args.itemId],
      );
      if (!item) throw new Error('Culture not found');
      if (args.percent === null && args.radiusMm === null) throw new Error('A check needs a percent colonized or a radius');
      if (args.checkedOn < item.made_on) throw new Error("A check can't be dated before the culture was made");
      const at = deps.now();
      const check: LocalCheck = {
        id: deps.newId(), item_id: args.itemId, checked_on: args.checkedOn, percent: args.percent,
        radius_mm: args.radiusMm, note: args.note?.trim() || null,
      };
      await db.transaction(async () => {
        await db.run(
          `insert into colonization_checks (id, account_id, item_id, checked_on, percent, radius_mm, note, source, created_at, updated_at, local_pending)
           values (?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, 1)`,
          [check.id, item.account_id, check.item_id, check.checked_on, check.percent, check.radius_mm, check.note, at, at],
        );
        await enqueue(db, { op: 'check', summary: `Check on ${item.code}`, check }, at);
      });
      return check;
    },

    /** Removes a check; one still waiting to be sent is simply dropped. */
    async removeCheck(id: string): Promise<void> {
      const c = await db.first<{ deleted_at: string | null; code: string | null }>(
        'select c.deleted_at, i.code from colonization_checks c left join items i on i.id = c.item_id where c.id = ?',
        [id],
      );
      if (!c) throw new Error('Check not found');
      if (c.deleted_at) return;
      const at = deps.now();
      await db.transaction(async () => {
        const queued = (await pendingChanges(db, 'check')).find((q) => q.change.op === 'check' && q.change.check.id === id);
        if (queued) {
          await dropQueued(db, queued.seq);
          await db.run('delete from colonization_checks where id = ? and local_pending = 1', [id]);
          return;
        }
        await db.run('update colonization_checks set deleted_at = ?, local_pending = 1 where id = ?', [at, id]);
        await enqueue(db, { op: 'remove_check', summary: `Removed check on ${c.code ?? 'a culture'}`, id, prev_deleted_at: null }, at);
      });
    },

    /** Saves a photo entry now and queues the upload. `localUri` is the file kept on the phone. */
    async addPhoto(accountId: string, itemId: string, localUri: string, note?: string): Promise<LocalPhoto> {
      const item = await db.first<{ code: string }>('select code from items where id = ? and deleted_at is null', [itemId]);
      if (!item) throw new Error('Culture not found');
      const at = deps.now();
      const id = deps.newId();
      const photo: LocalPhoto = {
        id, item_id: itemId, photo_key: photoKey(accountId, id), note: note?.trim() || null, occurred_at: at, local_uri: localUri,
      };
      await db.transaction(async () => {
        await db.run(
          `insert into events (id, account_id, item_id, type, occurred_at, note, photo_key, local_uri, created_at, updated_at, local_pending)
           values (?, ?, ?, 'photo', ?, ?, ?, ?, ?, ?, 1)`,
          [id, accountId, itemId, at, photo.note, photo.photo_key, localUri, at, at],
        );
        await enqueue(db, { op: 'photo', summary: `Photo of ${item.code}`, photo }, at);
      });
      return photo;
    },

    /**
     * Removes a photo entry. One still waiting to upload is simply dropped; the
     * returned address is its file on the phone, for the caller to delete.
     */
    async removePhoto(id: string): Promise<{ discardedUri: string | null }> {
      const e = await db.first<{ type: string; deleted_at: string | null; local_uri: string | null; code: string | null }>(
        'select e.type, e.deleted_at, e.local_uri, i.code from events e left join items i on i.id = e.item_id where e.id = ?',
        [id],
      );
      // Same messages as remove_photo() on the server.
      if (!e) throw new Error('Photo not found');
      if (e.type !== 'photo') throw new Error('Only photos can be removed this way');
      if (e.deleted_at) return { discardedUri: null };
      const at = deps.now();
      let discardedUri: string | null = null;
      await db.transaction(async () => {
        const queued = (await pendingChanges(db, 'photo')).find((q) => q.change.op === 'photo' && q.change.photo.id === id);
        if (queued) {
          await dropQueued(db, queued.seq);
          await db.run('delete from events where id = ? and local_pending = 1', [id]);
          discardedUri = e.local_uri;
          return;
        }
        await db.run('update events set deleted_at = ?, local_pending = 1 where id = ?', [at, id]);
        await enqueue(db, { op: 'remove_photo', summary: `Removed photo on ${e.code ?? 'a culture'}`, id, prev_deleted_at: null }, at);
      });
      return { discardedUri };
    },

    async createStrain(accountId: string, name: string, species: string) {
      const clean = name.trim();
      const clash = await db.first<{ id: string }>(
        'select id from strains where lower(name) = lower(?) and deleted_at is null',
        [clean],
      );
      // Same constraint name the server reports, so the screen's message matches.
      if (clash) throw new Error('duplicate key value violates unique constraint "strains_name_uq"');
      const at = deps.now();
      const strain = { id: deps.newId(), account_id: accountId, name: clean, species: species.trim() || null };
      await db.transaction(async () => {
        await db.run(
          `insert into strains (id, account_id, name, species, created_at, updated_at, local_pending) values (?, ?, ?, ?, ?, ?, 1)`,
          [strain.id, strain.account_id, strain.name, strain.species, at, at],
        );
        await enqueue(db, { op: 'strain', summary: `New strain ${clean}`, strain }, at);
      });
      return strain;
    },

    async resolveRelabel(id: string): Promise<void> {
      const at = deps.now();
      const r = await db.first<{ old_code: string; new_code: string }>('select old_code, new_code from relabels where id = ?', [id]);
      await db.transaction(async () => {
        await db.run('update relabels set resolved_at = ?, local_pending = 1 where id = ?', [at, id]);
        await enqueue(db, { op: 'resolve_relabel', summary: `Relabel ${r?.old_code} → ${r?.new_code}`, id, resolved_at: at }, at);
      });
    },

    readItems: (ids: string[]) => readItems(db, ids),
  };
  return deps.canWrite === false ? readOnly(writer) : writer;
}

/** Same message the server gives (save_recipe and friends). */
export const VIEWER_REFUSAL = "Viewers can't change this lab";

/**
 * A viewer's phone: every change is refused before it's queued, so nothing waits
 * in the outbox only to be refused by the server. Reading back items still works.
 */
function readOnly<T extends Record<string, unknown>>(writer: T): T {
  const out: Record<string, unknown> = {};
  for (const [name, fn] of Object.entries(writer)) {
    out[name] = name === 'readItems' ? fn : async () => {
      throw new Error(VIEWER_REFUSAL);
    };
  }
  return out as T;
}

export type LocalWriter = ReturnType<typeof localWriter>;
