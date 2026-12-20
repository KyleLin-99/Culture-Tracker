// Sending a queued photo: upload the file, save the history entry, then let go of the
// phone's copy, and only then. Uses a hand-made Supabase client.
import { describe, expect, it, jest } from '@jest/globals';
import type { SupabaseClient } from '@supabase/supabase-js';

import { createWriteRemote, type PhotoFiles } from '../remoteWrite';

const photo = {
  id: 'ev-1', item_id: 'it-1', photo_key: 'lab-1/ev-1.jpg', note: 'day 5',
  occurred_at: '2026-11-23T12:00:00.000Z', local_uri: 'file:///photos/a.jpg',
};

function setup(opts: { uploadError?: unknown; rpcError?: unknown } = {}) {
  const log: string[] = [];
  const supabase = {
    storage: {
      from: (bucket: string) => ({
        upload: async (key: string, _bytes: ArrayBuffer, o: { contentType: string; upsert: boolean }) => {
          log.push(`upload ${bucket}/${key} ${o.contentType} upsert=${o.upsert}`);
          return { error: opts.uploadError ?? null };
        },
      }),
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      log.push(`rpc ${name} ${args.p_id}`);
      return opts.rpcError ? { data: null, error: opts.rpcError } : { data: { id: args.p_id, updated_at: 'x' }, error: null };
    },
  } as unknown as SupabaseClient;
  const files: PhotoFiles = {
    read: jest.fn(async (uri: string) => { log.push(`read ${uri}`); return new ArrayBuffer(3); }),
    remove: jest.fn(async (uri: string) => { log.push(`remove ${uri}`); }),
  };
  return { remote: createWriteRemote(supabase, files), log };
}

describe('sending a photo', () => {
  it('uploads, saves the entry, then deletes the phone\'s copy, in that order', async () => {
    const { remote, log } = setup();
    await remote.applyPhoto(photo);
    expect(log).toEqual([
      'read file:///photos/a.jpg',
      'upload culture-photos/lab-1/ev-1.jpg image/jpeg upsert=false',
      'rpc apply_photo ev-1',
      'remove file:///photos/a.jpg',
    ]);
  });

  it('treats a file that is already there as uploaded (a retry after a dropped connection)', async () => {
    const { remote, log } = setup({ uploadError: { statusCode: '409', message: 'The resource already exists' } });
    await remote.applyPhoto(photo);
    expect(log.at(-1)).toBe('remove file:///photos/a.jpg');
  });

  it('keeps the file when the upload fails, so a retry can send it again', async () => {
    const { remote, log } = setup({ uploadError: { statusCode: '403', message: 'new row violates row-level security policy' } });
    await expect(remote.applyPhoto(photo)).rejects.toMatchObject({ statusCode: '403' });
    expect(log.some((l) => l.startsWith('rpc') || l.startsWith('remove'))).toBe(false);
  });

  it('keeps the file when saving the entry fails', async () => {
    const { remote, log } = setup({ rpcError: { message: 'limit_reached:photos:300' } });
    await expect(remote.applyPhoto(photo)).rejects.toMatchObject({ message: 'limit_reached:photos:300' });
    expect(log.some((l) => l.startsWith('remove'))).toBe(false);
  });

  it('refuses to send photos where it has no way to read files', async () => {
    const remote = createWriteRemote({} as SupabaseClient);
    await expect(remote.applyPhoto(photo)).rejects.toThrow('Photos can only be sent from the app');
  });
});
