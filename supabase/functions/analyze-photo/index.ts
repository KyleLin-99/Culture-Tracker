// Asks Claude to look at one plate photo and saves its suggestion.
//
// Runs as the signed-in person (their JWT), never with the service role: every
// read and write below is checked against their lab and role. Secrets (set with
// `supabase secrets set`): ANTHROPIC_API_KEY, and optionally ANALYSIS_MODEL.
// The flag (ai_contamination) and the daily cap are enforced in the database by
// reserve_ai_call(); a call that fails is given back with release_ai_call().
import { createClient } from 'npm:@supabase/supabase-js@2';

import { buildRequest, parseResult, PROMPT_VERSION, toBase64 } from '../_shared/contamination.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const DEFAULT_MODEL = 'claude-sonnet-5-5';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });

  const asUser = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: who } = await asUser.auth.getUser();
  if (!who.user) return reply(401, { error: 'Sign in first' });

  const { event_id } = await req.json().catch(() => ({}));
  if (typeof event_id !== 'string') return reply(400, { error: 'Missing event_id' });

  // Row-level security: only photos in the caller's labs are visible.
  const { data: ev } = await asUser
    .from('events')
    .select('id, account_id, item_id, type, photo_key, deleted_at')
    .eq('id', event_id)
    .maybeSingle();
  if (!ev || ev.type !== 'photo' || ev.deleted_at || !ev.photo_key) return reply(404, { error: 'Photo not found' });

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return reply(503, { error: 'AI readings are not set up yet' });

  // The flag, the role and the daily cap, counted before anything is spent.
  const { data: callId, error: reserveError } = await asUser.rpc('reserve_ai_call', {
    p_account_id: ev.account_id,
    p_kind: 'contamination',
  });
  if (reserveError) {
    const status = reserveError.code === 'LM001' ? 429 : reserveError.code === '42501' ? 403 : 400;
    return reply(status, { error: reserveError.message, code: reserveError.code });
  }

  const giveBack = () => asUser.rpc('release_ai_call', { p_id: callId });
  try {
    const { data: file, error: downloadError } = await asUser.storage.from('culture-photos').download(ev.photo_key);
    if (downloadError || !file) throw new Error('The photo file could not be read');

    const { data: item } = await asUser.from('items').select('medium, made_on').eq('id', ev.item_id).maybeSingle();
    const daysOld = item?.made_on ? Math.floor((Date.now() - Date.parse(item.made_on)) / 86_400_000) : null;

    const model = Deno.env.get('ANALYSIS_MODEL') || DEFAULT_MODEL;
    const body = buildRequest(model, toBase64(new Uint8Array(await file.arrayBuffer())), { medium: item?.medium ?? null, daysOld });
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`The AI service answered ${res.status}`);
    const result = parseResult(await res.json());

    const { data: saved, error: saveError } = await asUser.rpc('save_photo_analysis', {
      p_account_id: ev.account_id,
      p_event_id: ev.id,
      p_kind: 'contamination',
      p_result: result,
      p_model: model,
      p_prompt_version: PROMPT_VERSION,
    });
    if (saveError) throw saveError;
    return reply(200, { analysis: saved });
  } catch (e) {
    await giveBack();
    return reply(502, { error: e instanceof Error ? e.message : 'The reading failed' });
  }
});
