// A fake Supabase for the screen tests: a small lab (one strain, a TBG chain)
// served from memory, plus a record of every RPC call so tests can check what
// the app sent.
import { test as base, type Page, type Route } from '@playwright/test';

export const USER_ID = '00000000-0000-4000-8000-00000000000a';
export const ACCOUNT_ID = '00000000-0000-4000-8000-0000000000ac';
export const STRAIN_ID = '00000000-0000-4000-8000-000000000051';
const MADE_ON = '2026-11-23';
/** A 1 x 1 pixel PNG: stands in for a photo. */
export const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

type Row = Record<string, unknown> & { id: string; code: string; parent_id: string | null };

function item(id: string, code: string, kind: string, medium: string, generation: number, parent: string | null, status = 'active'): Row {
  return {
    id, account_id: ACCOUNT_ID, strain_id: STRAIN_ID, parent_id: parent, kind, medium,
    origin_prefix: kind === 'origin' ? code : null, origin_number: null,
    position: kind === 'transfer' ? 1 : null, backup_number: kind === 'backup' ? 1 : null,
    code, generation, status, location: null, made_on: MADE_ON, initials: 'KL', notes: null,
    created_at: `${MADE_ON}T12:00:00Z`, strains: { name: 'Blue Oyster' },
    media_batch_id: null, media_batches: null,
  };
}

/** The lab every test starts with. */
export function seedItems(): Row[] {
  return [
    item('o-tbg', 'TBG', 'origin', 'culture', 0, null),
    item('t-1', 'TBG-1', 'transfer', 'agar', 1, 'o-tbg'),
    item('t-2', 'TBG-2', 'transfer', 'agar', 1, 'o-tbg'),
    item('t-3', 'TBG-3', 'transfer', 'agar', 1, 'o-tbg'),
    item('t-2a', 'TBG-2A', 'transfer', 'agar', 2, 't-2'),
    item('t-3a', 'TBG-3A', 'transfer', 'lc', 2, 't-3'),
    item('t-3b', 'TBG-3B', 'transfer', 'lc', 2, 't-3', 'contaminated'),
  ];
}

const session = () => ({
  access_token: 'e2e-access',
  refresh_token: 'e2e-refresh',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {
    id: USER_ID, email: 'kyle@example.com', aud: 'authenticated', role: 'authenticated',
    app_metadata: {}, user_metadata: {}, created_at: '2026-11-16T00:00:00Z',
  },
});

/** Rows in tree order with depth relative to `rootId`, the way item_lineage returns them. */
function lineage(items: Row[], rootId: string) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const rows: (Row & { depth: number })[] = [];
  const ancestors: Row[] = [];
  for (let p = byId.get(rootId)?.parent_id; p; p = byId.get(p)?.parent_id) ancestors.unshift(byId.get(p)!);
  ancestors.forEach((a, i) => rows.push({ ...a, depth: i - ancestors.length }));
  const walk = (id: string, depth: number) => {
    rows.push({ ...byId.get(id)!, depth });
    items.filter((c) => c.parent_id === id).forEach((c) => walk(c.id, depth + 1));
  };
  walk(rootId, 0);
  return rows;
}

/** Lab records every test starts with: one run and one agar batch made in it. */
export function seedRecords() {
  const run = { id: 'run-1', account_id: ACCOUNT_ID, code: 'SR-001', method: 'pressure_cooker', psi: 15, minutes: 90, run_on: MADE_ON, notes: null, created_at: `${MADE_ON}T10:00:00Z` };
  const batch = { id: 'mb-1', account_id: ACCOUNT_ID, code: 'MB-001', kind: 'agar', recipe: 'MEA 2%', sterilization_run_id: 'run-1', made_on: MADE_ON, notes: null, created_at: `${MADE_ON}T11:00:00Z`, sterilization_runs: { code: 'SR-001' } };
  return { runs: [run] as Record<string, unknown>[], batches: [batch] as Record<string, unknown>[] };
}

/**
 * Growth checks: TBG and TBG-3 grew about 4 mm/day; TBG-3A only 2 mm/day over two
 * checks, so it's flagged as losing vigor.
 */
export function seedChecks(): Record<string, unknown>[] {
  const c = (id: string, item_id: string, checked_on: string, radius_mm: number, percent: number | null = null) => ({
    id, account_id: ACCOUNT_ID, item_id, checked_on, percent, radius_mm, note: null, source: 'manual',
    created_at: `${checked_on}T12:00:00Z`, deleted_at: null,
  });
  return [
    c('ck-1', 'o-tbg', '2026-11-27', 16),
    c('ck-2', 'o-tbg', '2026-11-29', 24),
    c('ck-3', 't-3', '2026-11-27', 17),
    c('ck-4', 't-3a', '2026-11-27', 8, 20),
    c('ck-5', 't-3a', '2026-11-29', 12, 30),
  ];
}

/** One saved recipe: MEA 2%, version 1, for 500 ml. */
export function seedRecipes(): Record<string, unknown>[] {
  return [
    {
      id: 'rc-mea-1', account_id: ACCOUNT_ID, family_id: 'fam-mea', version: 1, name: 'MEA 2%', kind: 'agar', volume_ml: 500,
      ingredients: [
        { name: 'Light malt extract', amount: 10, unit: 'g' },
        { name: 'Agar', amount: 10, unit: 'g' },
      ],
      steps: 'Cook 45 min at 15 psi', created_at: `${MADE_ON}T09:00:00Z`, deleted_at: null,
    },
  ];
}

export const OTHER_LAB_ID = '00000000-0000-4000-8000-0000000000bb';

export function seedStrains(): Record<string, unknown>[] {
  return [{ id: STRAIN_ID, account_id: ACCOUNT_ID, name: 'Blue Oyster', species: 'Pleurotus ostreatus', notes: null, created_at: MADE_ON }];
}

/**
 * Makes the user a member of a second lab (Friend Lab, which sorts first so it opens
 * first) with a strain and a culture of its own.
 */
export function joinSecondLab(lab: Lab) {
  lab.members.push({ account_id: OTHER_LAB_ID, user_id: USER_ID, role: 'tech', initials: 'KL', accounts: { name: 'Friend Lab' }, created_at: '2026-11-03T00:00:00Z' });
  lab.strains.push({ id: 'strain-friend', account_id: OTHER_LAB_ID, name: 'Friend Reishi', species: 'Ganoderma lingzhi', notes: null, created_at: MADE_ON });
  lab.items.push({ ...item('o-fr', 'FR', 'origin', 'culture', 0, null), account_id: OTHER_LAB_ID, strain_id: 'strain-friend', strains: { name: 'Friend Reishi' } });
}

/** Kyle owns his lab; a tech (JD) works in it too. */
export function seedMembers(): Record<string, unknown>[] {
  return [
    { account_id: ACCOUNT_ID, user_id: USER_ID, role: 'owner', initials: 'KL', accounts: { name: "Kyle's Lab" }, created_at: '2026-11-01T00:00:00Z' },
    { account_id: ACCOUNT_ID, user_id: '00000000-0000-4000-8000-0000000000b2', role: 'tech', initials: 'JD', accounts: { name: "Kyle's Lab" }, created_at: '2026-11-02T00:00:00Z' },
  ];
}

/** TBG-2's history: a transfer (fixed) and a note (editable). */
export function seedEvents(): Record<string, unknown>[] {
  return [
    { id: 'ev-transfer', account_id: ACCOUNT_ID, item_id: 't-2', type: 'transferred', note: '1 × agar: TBG-2A', contam_type: null, occurred_at: `${MADE_ON}T12:00:00Z`, deleted_at: null },
    { id: 'ev-note', account_id: ACCOUNT_ID, item_id: 't-2', type: 'note', note: 'Slow growth', contam_type: null, occurred_at: `${MADE_ON}T13:00:00Z`, deleted_at: null },
  ];
}

/** What contamination_trace() returns in the screen tests (the SR-002 example). */
export const TRACE_ROWS = [
  { factor: 'media_batch', factor_id: 'mb-2', label: 'MB-002', contaminated_with: 4, clean_with: 1, contaminated_total: 5, clean_total: 12, rate_with: 0.8, rate_without: 0.083, relative_risk: 9.6, p_value: 0.00986 },
  { factor: 'sterilization_run', factor_id: 'run-2', label: 'SR-002', contaminated_with: 4, clean_with: 1, contaminated_total: 5, clean_total: 12, rate_with: 0.8, rate_without: 0.083, relative_risk: 9.6, p_value: 0.00986 },
  { factor: 'parent', factor_id: 't-1', label: 'TBG-1', contaminated_with: 1, clean_with: 5, contaminated_total: 5, clean_total: 12, rate_with: 0.167, rate_without: 0.364, relative_risk: 0.46, p_value: 0.93 },
];

export type Lab = {
  items: Row[];
  runs: Record<string, unknown>[];
  batches: Record<string, unknown>[];
  /** What stats_rows() returns (filtered by its dates). */
  statsRows: Record<string, unknown>[];
  /** Memberships: the signed-in user's labs, and other people in their lab. */
  members: Record<string, unknown>[];
  /** Strains, from every lab the user belongs to (see joinSecondLab). */
  strains: Record<string, unknown>[];
  /** Shared lineage links (token 'tok' + n). */
  shareLinks: Record<string, unknown>[];
  /** Unused invites. */
  invites: Record<string, unknown>[];
  /** The lab's settings row, once saved. */
  settings: { backup_refresh_days: Record<string, number> } | null;
  /** Growth check-ins. */
  checks: Record<string, unknown>[];
  /** Every saved recipe version. */
  recipes: Record<string, unknown>[];
  /** History entries (notes, transfers…) by item. */
  events: Record<string, unknown>[];
  /** Plates to relabel after an offline code conflict. */
  relabels: Record<string, unknown>[];
  /** Technique changes (Stats markers), removed ones kept with deleted_at. */
  techniqueChanges: Record<string, unknown>[];
  /** Every insert the app made: table and request body. */
  inserts: { table: string; body: Record<string, unknown> }[];
  /** What signup_status() answers: open to new sign-ups or full, and the minimum app version. */
  status: { open: boolean; min_app_version: string; message: string };
  /** Emails that asked for a place on the waitlist. */
  waitlist: string[];
  /** Back office: whether the signed-in person is an admin, and what it lists. */
  admin: {
    isAdmin: boolean;
    users: Record<string, unknown>[];
    waitlist: Record<string, unknown>[];
    audit: Record<string, unknown>[];
    flags: Record<string, unknown>[];
    feedback: Record<string, unknown>[];
    /** When set, the person has asked to delete their account. */
    deletion: { purge_after: string } | null;
    /** The person is the only owner of a lab with other people, so deletion is refused. */
    deletionBlocked: boolean;
  };
  /** Feature flags that are on for the signed-in person (my_flags). */
  flags: string[];
  /** Files the app uploaded to the photo bucket, by path. */
  uploads: string[];
  /** AI suggestions on photos (what analyze-photo saved). */
  analyses: Record<string, unknown>[];
  /** Every RPC call the app made: function name and request body. */
  rpcCalls: { fn: string; body: Record<string, unknown> }[];
};

async function mockSupabase(page: Page, lab: Lab) {
  await page.route('http://127.0.0.1:54321/**', async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const path = url.pathname;
    // account_id=eq.<lab>: only that lab's rows. Without it, all of them (row-level
    // security allows every lab you belong to).
    const accountFilter = url.searchParams.get('account_id')?.replace(/^eq\./, '');
    const inLab = <T extends Record<string, unknown>>(rows: T[]) =>
      rows.filter((r) => !accountFilter || r.account_id === accountFilter);

    if (path.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, body: '' });
    if (path.startsWith('/auth/v1/user')) return json(session().user);
    if (path.startsWith('/auth/v1/otp')) {
      // A full app refuses new users in a trigger; GoTrue reports it like this.
      if (!lab.status.open) return json({ code: 'unexpected_failure', error_code: 'unexpected_failure', msg: 'Database error saving new user' }, 500);
      return json({});
    }
    if (path.startsWith('/functions/v1/send-feedback')) return json({ ok: true });
    if (path.startsWith('/rest/v1/deletion_requests')) return json(lab.admin.deletion ? [lab.admin.deletion] : []);
    if (path.startsWith('/rest/v1/feature_flags')) return json(lab.admin.flags);
    if (path.startsWith('/rest/v1/members')) {
      const user = url.searchParams.get('user_id')?.replace(/^eq\./, '');
      const account = url.searchParams.get('account_id')?.replace(/^eq\./, '');
      return json(lab.members.filter((m) => (!user || m.user_id === user) && (!account || m.account_id === account)));
    }
    if (path.startsWith('/rest/v1/share_links')) {
      if (req.method() === 'PATCH') {
        const id = url.searchParams.get('id')?.replace(/^eq\./, '');
        lab.shareLinks.filter((l) => l.id === id).forEach((l) => (l.revoked_at = new Date().toISOString()));
        return json([]);
      }
      return json(lab.shareLinks.filter((l) => !l.revoked_at));
    }
    if (path.startsWith('/rest/v1/invites')) {
      if (req.method() === 'PATCH') {
        const id = url.searchParams.get('id')?.replace(/^eq\./, '');
        lab.invites.filter((i) => i.id === id).forEach((i) => (i.revoked_at = new Date().toISOString()));
        return json([]);
      }
      return json(lab.invites.filter((i) => !i.revoked_at && !i.accepted_at));
    }
    if (path.startsWith('/rest/v1/strains')) {
      // Like row-level security: every lab you belong to, unless the request names one.
      const id = url.searchParams.get('id')?.replace(/^eq\./, '');
      const rows = inLab(lab.strains).filter((s) => !id || s.id === id);
      return json(single ? rows[0] ?? {} : rows);
    }
    if (path.startsWith('/rest/v1/items')) {
      const id = url.searchParams.get('id')?.replace(/^eq\./, '');
      if (single && id) return json(lab.items.find((i) => i.id === id) ?? {}, lab.items.some((i) => i.id === id) ? 200 : 406);
      const kind = url.searchParams.get('kind')?.replace(/^eq\./, '');
      const status = url.searchParams.get('status')?.replace(/^eq\./, '');
      // media_batch_id=in.(<ids>): cultures made on those batches (the batch and run pages).
      const onBatches = url.searchParams.get('media_batch_id');
      if (onBatches) {
        const ids = onBatches.replace(/^in\.\(/, '').replace(/\)$/, '').split(',');
        return json(lab.items.filter((i) => ids.includes(i.media_batch_id as string) && !i.deleted_at));
      }
      // refresh_of=eq.<id> or refresh_of=in.(<ids>): cultures refreshing those backups, newest first.
      const ref = url.searchParams.get('refresh_of');
      if (ref) {
        const ids = ref.replace(/^(eq\.|in\.\()/, '').replace(/\)$/, '').split(',');
        return json([...lab.items].reverse().filter((i) => ids.includes(i.refresh_of as string)));
      }
      return json(inLab([...lab.items].reverse()).filter((i) => (!kind || i.kind === kind) && (!status || i.status === status)));
    }
    if (path.startsWith('/rest/v1/lab_settings')) {
      return json(lab.settings ? [lab.settings] : []);
    }
    if (path.startsWith('/rest/v1/events')) {
      if (req.method() === 'POST') {
        const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
        lab.inserts.push({ table: 'events', body });
        const row = { id: `ev-${lab.events.length + 1}`, occurred_at: new Date().toISOString(), contam_type: null, deleted_at: null, ...body };
        lab.events.push(row);
        return json(single ? row : [row], 201);
      }
      const itemId = url.searchParams.get('item_id')?.replace(/^eq\./, '');
      return json(lab.events.filter((e) => e.item_id === itemId && !e.deleted_at).reverse());
    }
    if (path.startsWith('/rest/v1/colonization_checks')) {
      const ids = (url.searchParams.get('item_id') ?? '').replace(/^in\.\(|\)$/g, '').split(',');
      return json(lab.checks.filter((c) => ids.includes(c.item_id as string) && !c.deleted_at));
    }
    if (path.startsWith('/rest/v1/recipes')) {
      const family = url.searchParams.get('family_id')?.replace(/^eq\./, '');
      return json(lab.recipes.filter((r) => !family || r.family_id === family));
    }
    if (path.startsWith('/rest/v1/technique_changes')) {
      if (req.method() === 'POST') {
        const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
        lab.inserts.push({ table: 'technique_changes', body });
        // Like the "writers insert" policy: viewers are refused.
        const me = lab.members.find((m) => m.account_id === body.account_id && m.user_id === USER_ID);
        if (!me || me.role === 'viewer') {
          return json({ code: '42501', message: 'new row violates row-level security policy for table "technique_changes"' }, 403);
        }
        const row = { id: `tc-${lab.techniqueChanges.length + 1}`, note: null, created_at: new Date().toISOString(), deleted_at: null, ...body };
        lab.techniqueChanges.push(row);
        return json(single ? row : [], 201);
      }
      if (req.method() === 'PATCH') {
        const id = url.searchParams.get('id')?.replace(/^eq\./, '');
        const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
        lab.inserts.push({ table: 'technique_changes:update', body: { id, ...body } });
        lab.techniqueChanges.filter((c) => c.id === id).forEach((c) => Object.assign(c, body));
        return json([]);
      }
      // Live ones, oldest first (changed_on, then created_at).
      const rows = inLab(lab.techniqueChanges)
        .filter((c) => !c.deleted_at)
        .sort((a, b) => `${a.changed_on} ${a.created_at}`.localeCompare(`${b.changed_on} ${b.created_at}`));
      return json(rows);
    }
    if (path.startsWith('/rest/v1/relabels')) {
      if (req.method() === 'PATCH') {
        const id = url.searchParams.get('id')?.replace(/^eq\./, '');
        const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
        lab.inserts.push({ table: 'relabels:update', body: { id, ...body } });
        lab.relabels = lab.relabels.filter((r) => r.id !== id);
        return json([]);
      }
      return json(lab.relabels);
    }

    // Sterilization runs and media batches: list, and insert with an automatic code.
    for (const [table, rows, prefix] of [
      ['sterilization_runs', lab.runs, 'SR'],
      ['media_batches', lab.batches, 'MB'],
    ] as const) {
      if (!path.startsWith(`/rest/v1/${table}`)) continue;
      if (req.method() === 'POST') {
        const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
        lab.inserts.push({ table, body });
        const run = lab.runs.find((r) => r.id === body.sterilization_run_id);
        const row = {
          id: `${prefix.toLowerCase()}-${rows.length + 1}`,
          code: `${prefix}-${String(rows.length + 1).padStart(3, '0')}`,
          created_at: new Date().toISOString(),
          ...body,
          ...(table === 'media_batches'
            ? {
                sterilization_runs: run ? { code: run.code } : null,
                recipes: (() => {
                  const r = lab.recipes.find((x) => x.id === body.recipe_id);
                  return r ? { name: r.name, version: r.version, family_id: r.family_id } : null;
                })(),
              }
            : {}),
        };
        rows.unshift(row);
        return json(single ? row : [row], 201);
      }
      // id=eq.<id> (one, by id) and sterilization_run_id=eq.<id> (a run's batches, by code).
      const id = url.searchParams.get('id')?.replace(/^eq\./, '');
      if (single && id) {
        const row = rows.find((r) => r.id === id);
        return row ? json(row) : json({ message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' }, 406);
      }
      const kind = url.searchParams.get('kind')?.replace(/^eq\./, '');
      const runId = url.searchParams.get('sterilization_run_id')?.replace(/^eq\./, '');
      const found = rows.filter((r) => (!kind || r.kind === kind) && (!runId || r.sterilization_run_id === runId) && !r.deleted_at);
      return json(runId ? [...found].sort((a, b) => String(a.code).localeCompare(String(b.code))) : found);
    }

    // Photo storage: signed addresses, the image itself, and uploads.
    if (path === '/storage/v1/object/sign/culture-photos' && req.method() === 'POST') {
      const { paths } = (req.postDataJSON() ?? { paths: [] }) as { paths: string[] };
      return json(paths.map((p) => ({ error: null, path: p, signedURL: `/object/sign/culture-photos/${p}?token=t` })));
    }
    if (path.startsWith('/storage/v1/object/sign/culture-photos/')) {
      return route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(PNG_1X1, 'base64') });
    }
    if (path.startsWith('/storage/v1/object/culture-photos/') && req.method() === 'POST') {
      lab.uploads.push(decodeURIComponent(path.slice('/storage/v1/object/culture-photos/'.length)));
      return json({ Key: path });
    }

    // The AI Edge Function: saves a canned suggestion for the photo.
    if (path === '/functions/v1/analyze-photo' && req.method() === 'POST') {
      const { event_id } = (req.postDataJSON() ?? {}) as { event_id: string };
      lab.rpcCalls.push({ fn: 'analyze-photo', body: { event_id } });
      const row = {
        id: `an-${lab.analyses.length + 1}`, event_id, kind: 'contamination', model: 'claude-test', prompt_version: 'contamination-v1',
        result: { contaminant: 'trichoderma', confidence: 0.7, notes: 'Green patch at the lower edge.' },
        verdict: null, created_at: '2026-11-25T12:00:00Z',
      };
      lab.analyses.push(row);
      return json({ analysis: row });
    }
    if (path.startsWith('/rest/v1/photo_analyses')) {
      const ids = (url.searchParams.get('event_id') ?? '').replace(/^in\.\(|\)$/g, '').split(',');
      return json(lab.analyses.filter((a) => ids.includes(String(a.event_id))));
    }

    if (path.startsWith('/rest/v1/rpc/')) {
      const fn = path.slice('/rest/v1/rpc/'.length);
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      lab.rpcCalls.push({ fn, body });

      if (fn === 'signup_status') return json(lab.status);
      if (fn === 'my_flags') return json(lab.flags);
      if (fn === 'set_analysis_verdict') {
        const a = lab.analyses.find((x) => x.id === body.p_id);
        if (!a) return json({ message: 'Suggestion not found', code: 'P0002' }, 400);
        a.verdict = body.p_verdict;
        return json(a);
      }
      if (fn === 'apply_photo') {
        const row = {
          id: body.p_id, account_id: ACCOUNT_ID, item_id: body.p_item_id, type: 'photo', note: body.p_note, contam_type: null,
          photo_key: body.p_photo_key, occurred_at: body.p_occurred_at, deleted_at: null,
        };
        lab.events.push(row);
        return json(row);
      }
      if (fn === 'remove_photo') {
        const e = lab.events.find((x) => x.id === body.p_id);
        if (!e) return json({ message: 'Photo not found', code: 'P0002' }, 400);
        e.deleted_at = new Date().toISOString();
        return json(e);
      }
      if (fn === 'join_waitlist') {
        lab.waitlist.push(String(body.p_email).trim().toLowerCase());
        return json(null);
      }
      if (fn === 'send_feedback') {
        const row = { id: `fb-${lab.admin.feedback.length + 1}`, created_at: '2026-11-24T12:00:00Z', email: 'kyle@example.com', kind: body.p_kind, message: body.p_message, diagnostics: body.p_diagnostics, status: 'new', emailed: false };
        lab.admin.feedback.push(row);
        return json(row.id);
      }
      if (fn === 'export_lab') return json({ lab: { name: 'Test Lab' }, strains: seedStrains(), cultures: lab.items, history: [] });
      if (fn === 'request_account_deletion') {
        if (lab.admin.deletionBlocked) {
          return json({ message: 'Make someone else an owner of "Test Lab" first, or remove the other people, then try again.', code: 'P0001' }, 400);
        }
        lab.admin.deletion = { purge_after: '2026-12-24T00:00:00Z' };
        return json('2026-12-24T00:00:00Z');
      }
      if (fn === 'cancel_account_deletion') {
        lab.admin.deletion = null;
        return json(null);
      }
      if (fn === 'am_i_admin') return json(lab.admin.isAdmin);
      if (fn.startsWith('admin_') && !lab.admin.isAdmin) return json({ message: "Only the app's administrators can do this", code: '42501' }, 403);
      if (fn === 'admin_overview') {
        return json({
          users: lab.admin.users.length, max_users: 25, signups_open: lab.status.open, min_app_version: lab.status.min_app_version,
          message: lab.status.message, labs: 2, waitlist_pending: lab.admin.waitlist.filter((w) => !w.approved_at).length,
          by_tier: { standard: lab.admin.users.length },
        });
      }
      if (fn === 'admin_list_users') {
        const q = String(body.p_search ?? '').toLowerCase();
        return json(lab.admin.users.filter((u) => String(u.email).includes(q)));
      }
      if (fn === 'admin_set_tier') {
        lab.admin.users.filter((u) => u.user_id === body.p_user_id).forEach((u) => (u.tier = body.p_tier));
        lab.admin.audit.unshift({ id: lab.admin.audit.length + 1, created_at: '2026-11-24T12:00:00Z', admin_email: 'kyle@example.com', action: 'set_tier', target_email: 'friend@example.com', detail: { to: body.p_tier } });
        return json(null);
      }
      if (fn === 'admin_set_early_access') {
        lab.admin.users.filter((u) => u.user_id === body.p_user_id).forEach((u) => (u.early_access = body.p_on));
        return json(null);
      }
      if (fn === 'admin_list_waitlist') return json(lab.admin.waitlist);
      if (fn === 'admin_approve_waitlist') {
        lab.admin.waitlist.filter((w) => w.id === body.p_id).forEach((w) => (w.approved_at = '2026-11-24T12:00:00Z'));
        return json(null);
      }
      if (fn === 'admin_set_setting') {
        if (body.p_key === 'signups_open') lab.status.open = Boolean(body.p_value);
        if (body.p_key === 'min_app_version') lab.status.min_app_version = String(body.p_value);
        if (body.p_key === 'maintenance_message') lab.status.message = String(body.p_value);
        return json(null);
      }
      if (fn === 'admin_list_feedback') return json(lab.admin.feedback);
      if (fn === 'admin_set_feedback_status') {
        lab.admin.feedback.filter((f) => f.id === body.p_id).forEach((f) => (f.status = body.p_status));
        return json(null);
      }
      if (fn === 'admin_audit_log') return json(lab.admin.audit);
      if (fn === 'admin_set_flag') {
        const f = lab.admin.flags.find((x) => x.key === body.p_key);
        if (f) Object.assign(f, { enabled: body.p_enabled, early_access_only: body.p_early_access_only });
        else lab.admin.flags.push({ key: body.p_key, enabled: body.p_enabled, early_access_only: body.p_early_access_only, description: '' });
        return json(null);
      }
      if (fn === 'item_lineage') return json(lineage(lab.items, String(body.p_item_id)));
      if (fn === 'strain_tree') return json(lineage(lab.items, 'o-tbg'));
      if (fn === 'contamination_trace') return json(TRACE_ROWS);
      if (fn === 'create_share_link') {
        const row = { id: `sl-${lab.shareLinks.length + 1}`, token: `tok${lab.shareLinks.length + 1}abcdefghjkmnpqrstuvw`, created_at: new Date().toISOString(), expires_at: '2026-12-31T00:00:00Z', revoked_at: null };
        lab.shareLinks.push(row);
        return json([row]);
      }
      if (fn === 'shared_lineage') {
        const link = lab.shareLinks.find((l) => l.token === body.p_token && !l.revoked_at);
        if (!link) return json({ message: 'This link has expired or been turned off. Ask for a new one.', code: 'P0002' }, 400);
        const byId = new Map(lab.items.map((i) => [i.id, i]));
        return json({
          strain: { name: 'Blue Oyster', species: 'Pleurotus ostreatus' },
          expires_at: link.expires_at,
          tree: lineage(lab.items, 'o-tbg').map((t) => ({
            code: t.code, parent_code: t.parent_id ? byId.get(t.parent_id)?.code ?? null : null, kind: t.kind, medium: t.medium,
            status: t.status, generation: t.generation, made_on: t.made_on, depth: t.depth,
          })),
        });
      }
      if (fn === 'invite_member') {
        const row = { id: `inv-${lab.invites.length + 1}`, role: body.p_role, created_at: new Date().toISOString(), expires_at: '2026-12-31T00:00:00Z', revoked_at: null, accepted_at: null };
        lab.invites.push(row);
        return json([{ ...row, code: 'K7QD-M3XP' }]);
      }
      if (fn === 'accept_invite') {
        if (String(body.p_code).replace(/[^A-Z0-9]/gi, '').toUpperCase() !== 'JOIN2LAB') {
          return json({ message: "That code isn't valid. Codes work once and expire after 7 days; ask for a new one.", code: 'P0002' }, 400);
        }
        lab.members.push({ account_id: OTHER_LAB_ID, user_id: USER_ID, role: 'viewer', initials: String(body.p_initials), accounts: { name: 'Friend Lab' }, created_at: new Date().toISOString() });
        return json(OTHER_LAB_ID);
      }
      if (fn === 'set_member_role') {
        lab.members.filter((m) => m.account_id === body.p_account_id && m.user_id === body.p_user_id).forEach((m) => (m.role = body.p_role));
        return json(null);
      }
      if (fn === 'remove_member') {
        lab.members = lab.members.filter((m) => !(m.account_id === body.p_account_id && m.user_id === body.p_user_id));
        return json(null);
      }
      if (fn === 'create_account') {
        const id = `00000000-0000-4000-8000-0000000000${String(lab.members.length + 10).padStart(2, '0')}`;
        lab.members.push({ account_id: id, user_id: USER_ID, role: 'owner', initials: String(body.p_initials), accounts: { name: String(body.p_name) }, created_at: new Date().toISOString() });
        return json(id);
      }
      if (fn === 'stats_rows') {
        return json(lab.statsRows.filter((r) => (r.made_on as string) >= String(body.p_from) && (r.made_on as string) <= String(body.p_to)));
      }
      if (fn === 'set_backup_refresh') {
        lab.settings = { backup_refresh_days: { ...lab.settings?.backup_refresh_days, ...(body.p_days as Record<string, number>) } };
        return json({ id: 'settings-1', account_id: ACCOUNT_ID, ...lab.settings });
      }
      if (fn === 'apply_check') {
        const row = {
          id: body.p_id, account_id: ACCOUNT_ID, item_id: body.p_item_id, checked_on: body.p_checked_on,
          percent: body.p_percent, radius_mm: body.p_radius_mm, note: body.p_note, source: 'manual',
          created_at: new Date().toISOString(), deleted_at: null,
        };
        lab.checks.push(row);
        return json(row);
      }
      if (fn === 'remove_check') {
        const c = lab.checks.find((x) => x.id === body.p_id)!;
        c.deleted_at = new Date().toISOString();
        return json(c);
      }
      if (fn === 'save_recipe') {
        const family = (body.p_family_id as string | null) ?? `fam-${lab.recipes.length + 1}`;
        const version = lab.recipes.filter((r) => r.family_id === family).length + 1;
        const row = {
          id: `rc-${lab.recipes.length + 1}`, account_id: ACCOUNT_ID, family_id: family, version, name: body.p_name,
          kind: body.p_kind, volume_ml: body.p_volume_ml, ingredients: body.p_ingredients, steps: body.p_steps,
          created_at: new Date().toISOString(), deleted_at: null,
        };
        lab.recipes.push(row);
        return json(row);
      }
      if (fn === 'archive_recipe') {
        lab.recipes.filter((r) => r.family_id === body.p_family_id).forEach((r) => (r.deleted_at = new Date().toISOString()));
        return json(null);
      }
      if (fn === 'set_item_status') {
        const row = lab.items.find((x) => x.id === body.p_item_id)!;
        row.status = body.p_status;
        lab.events.push({ id: `ev-status-${lab.events.length}`, account_id: ACCOUNT_ID, item_id: row.id, type: body.p_status, note: body.p_note, contam_type: body.p_contam_type, occurred_at: new Date().toISOString(), deleted_at: null });
        return json(row);
      }
      if (fn === 'edit_note') {
        const e = lab.events.find((x) => x.id === body.p_id);
        if (!e) return json({ message: 'Note not found' }, 400);
        if (body.p_delete) e.deleted_at = new Date().toISOString();
        else e.note = body.p_note;
        return json(e);
      }
      if (fn === 'lookup_code') {
        const q = String(body.p_query);
        return json(
          lab.items
            .filter((i) => i.code.startsWith(q) && (!body.p_account_id || i.account_id === body.p_account_id))
            .map((i) => ({ ...i, strain_name: (i.strains as { name: string }).name, exact: i.code === q })),
        );
      }
      if (fn === 'refresh_backup') {
        // Same choice as refresh_backup(): from the parent while it's active, else from the backup.
        const old = lab.items.find((i) => i.id === body.p_backup_id)!;
        const parent = lab.items.find((i) => i.id === old.parent_id);
        const fromParent = parent?.status === 'active';
        const base = fromParent ? parent! : old;
        const backup = fromParent;
        const k = lab.items.filter((i) => i.parent_id === base.id && (i.kind === 'backup') === backup).length + 1;
        const code = backup ? `${base.code}(${k})` : `${base.code}-${k}`;
        const made = { ...item(`${base.id}-r${k}`, code, backup ? 'backup' : 'transfer', String(old.medium), Number(base.generation), base.id), refresh_of: old.id };
        lab.items.push(made);
        return json(made);
      }
      if (fn === 'create_transfers' || fn === 'create_backups') {
        const parent = lab.items.find((i) => i.id === body.p_parent_id)!;
        const backup = fn === 'create_backups';
        const siblings = lab.items.filter((i) => i.parent_id === parent.id && (i.kind === 'backup') === backup).length;
        const made = Array.from({ length: Number(body.p_count) }, (_, n) => {
          const k = siblings + n + 1;
          const code = backup ? `${parent.code}(${k})` : `${parent.code}${/[0-9]$/.test(parent.code) ? String.fromCharCode(64 + k) : k}`;
          return item(`${parent.id}-${backup ? 'b' : 't'}${k}`, code, backup ? 'backup' : 'transfer', String(body.p_medium), Number(parent.generation), parent.id);
        });
        lab.items.push(...made);
        return json(made);
      }
      return json({ message: `Unmocked RPC ${fn}` }, 404);
    }
    return json({ message: `Unmocked ${req.method()} ${path}` }, 404);
  });
}

/**
 * `lab`: the fake lab for this test.
 * `signedIn`: a page with a saved session, so the app opens past sign-in.
 */
export const test = base.extend<{ lab: Lab; signedIn: Page }>({
  lab: async ({}, use) => {
    await use({ items: seedItems(), ...seedRecords(), statsRows: [], members: seedMembers(), strains: seedStrains(), invites: [], shareLinks: [], settings: null, checks: seedChecks(), recipes: seedRecipes(), events: seedEvents(), relabels: [], techniqueChanges: [], inserts: [], rpcCalls: [], status: { open: true, min_app_version: '0.0.0', message: '' }, waitlist: [], flags: [], uploads: [], analyses: [], admin: { isAdmin: false, users: [], waitlist: [], audit: [], flags: [], feedback: [], deletion: null, deletionBlocked: false } });
  },
  page: async ({ page, lab }, use) => {
    await mockSupabase(page, lab);
    await use(page);
  },
  signedIn: async ({ page }, use) => {
    // supabase-js stores the session under sb-<first part of the host>-auth-token.
    await page.addInitScript((s) => localStorage.setItem('sb-127-auth-token', s), JSON.stringify(session()));
    await use(page);
  },
});

export { expect } from '@playwright/test';

/** Opens a tab from the bottom bar (Home, Strains, Lab, More). */
export async function openTab(page: import('@playwright/test').Page, name: 'Home' | 'Strains' | 'Lab' | 'More') {
  await page.getByRole('tab', { name }).click();
}
