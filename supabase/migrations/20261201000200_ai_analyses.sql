-- AI suggestions on plate photos (feature flag `ai_contamination`, off by default).
--
-- An Edge Function (supabase/functions/analyze-photo) asks Claude to look at one
-- photo and saves what it suggests. Claude only ever SUGGESTS: a person confirms
-- or rejects it, and nothing about a culture changes until they act.
--
-- The function runs as the signed-in person (their JWT), never with the service
-- role, so every step below is checked against their lab and role:
--   reserve_ai_call()     -> flag on? allowed to write? under today's cap? (counts the call)
--   save_photo_analysis() -> stores the suggestion for a photo in their lab
--   set_analysis_verdict()-> confirm or reject it
--   release_ai_call()     -> gives the call back when Claude couldn't answer

insert into public.feature_flags (key, enabled, early_access_only, description)
values ('ai_contamination', false, true, 'Suggest contamination from plate photos (needs the Anthropic key)')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Calls per person per rolling 24 hours (even Special is capped, to protect the bill)
-- ---------------------------------------------------------------------------

insert into public.plan_limits (tier, limit_key, value) values
  ('standard', 'ai_calls_per_day', 5),
  ('paid1',    'ai_calls_per_day', 30),
  ('paid2',    'ai_calls_per_day', 100),
  ('special',  'ai_calls_per_day', 200);

-- Whether a flag is on for a person (the same rule as my_flags()).
create function private.flag_on(p_user uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.feature_flags f
    where f.key = p_key and f.enabled
      and (not f.early_access_only
           or coalesce((select early_access from public.profiles where user_id = p_user), false))
  );
$$;
revoke all on function private.flag_on(uuid, text) from public;

-- ---------------------------------------------------------------------------
-- Usage: one row per call, so the daily cap can be counted
-- ---------------------------------------------------------------------------

create table public.ai_usage (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.accounts (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('contamination', 'colonization', 'voice')),
  created_at  timestamptz not null default now(),
  unique (account_id, id)
);
create index ai_usage_user_idx on public.ai_usage (user_id, created_at desc);

alter table public.ai_usage enable row level security;
create policy "read own usage" on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(account_id));
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;  -- written only by reserve_ai_call()

-- ---------------------------------------------------------------------------
-- Suggestions
-- ---------------------------------------------------------------------------

create table public.photo_analyses (
  id             uuid primary key default gen_random_uuid(),
  account_id     uuid not null references public.accounts (id) on delete cascade,
  event_id       uuid not null,
  kind           text not null check (kind in ('contamination', 'colonization')),
  result         jsonb not null check (jsonb_typeof(result) = 'object'),
  model          text not null,
  prompt_version text not null,
  verdict        text check (verdict in ('confirmed', 'rejected')),
  verdict_by     uuid,
  verdict_at     timestamptz,
  created_by     uuid default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (account_id, id),
  foreign key (account_id, event_id) references public.events (account_id, id)
);
create index photo_analyses_event_idx on public.photo_analyses (event_id);
create trigger photo_analyses_updated_at before update on public.photo_analyses
  for each row execute function private.set_updated_at();

alter table public.photo_analyses enable row level security;
create policy "members read analyses" on public.photo_analyses for select to authenticated
  using (private.is_member(account_id));
revoke all on public.photo_analyses from anon, authenticated;
grant select on public.photo_analyses to authenticated;  -- written only by the functions below

-- ---------------------------------------------------------------------------
-- Functions (all check who is calling; none is callable signed out)
-- ---------------------------------------------------------------------------

create function public.reserve_ai_call(p_account_id uuid, p_kind text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_flag text;
  v_used bigint;
  v_id   uuid;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not private.can_write(p_account_id) then
    raise exception 'Viewers can''t change this lab' using errcode = '42501';
  end if;
  v_flag := case p_kind
              when 'contamination' then 'ai_contamination'
              when 'colonization'  then 'ai_colonization'
              when 'voice'         then 'voice_logging'
            end;
  if v_flag is null then
    raise exception 'Unknown kind of AI call' using errcode = '22023';
  end if;
  if not private.flag_on(v_user, v_flag) then
    raise exception 'This feature isn''t turned on for your account' using errcode = 'P0001';
  end if;

  select count(*) into v_used from public.ai_usage
   where user_id = v_user and created_at > now() - interval '24 hours';
  perform private.check_limit(private.tier_of(v_user), 'ai_calls_per_day', v_used);

  insert into public.ai_usage (account_id, user_id, kind) values (p_account_id, v_user, p_kind)
  returning id into v_id;
  return v_id;
end;
$$;

-- Gives a call back (Claude couldn't answer), so a failure doesn't use up the day.
create function public.release_ai_call(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.ai_usage where id = p_id and user_id = (select auth.uid());
$$;

create function public.save_photo_analysis(
  p_account_id     uuid,
  p_event_id       uuid,
  p_kind           text,
  p_result         jsonb,
  p_model          text,
  p_prompt_version text
)
returns public.photo_analyses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.photo_analyses;
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if not private.can_write(p_account_id) then
    raise exception 'Viewers can''t change this lab' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.events
     where id = p_event_id and account_id = p_account_id and type = 'photo' and deleted_at is null) then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
  insert into public.photo_analyses (account_id, event_id, kind, result, model, prompt_version)
  values (p_account_id, p_event_id, p_kind, p_result, p_model, p_prompt_version)
  returning * into v;
  return v;
end;
$$;

-- Confirm or reject a suggestion. The answer is kept (it becomes the labelled data
-- the prompt is measured against); answering the same way again is harmless.
create function public.set_analysis_verdict(p_id uuid, p_verdict text)
returns public.photo_analyses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.photo_analyses;
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_verdict not in ('confirmed', 'rejected') then
    raise exception 'Answer is confirmed or rejected' using errcode = '22023';
  end if;
  select * into v from public.photo_analyses where id = p_id and deleted_at is null;
  if not found or not private.is_member(v.account_id) then
    raise exception 'Suggestion not found' using errcode = 'P0002';
  end if;
  if not private.can_write(v.account_id) then
    raise exception 'Viewers can''t change this lab' using errcode = '42501';
  end if;
  if v.verdict is not null then
    if v.verdict = p_verdict then
      return v;
    end if;
    raise exception 'This suggestion was already answered' using errcode = 'P0001';
  end if;
  update public.photo_analyses
     set verdict = p_verdict, verdict_by = (select auth.uid()), verdict_at = now()
   where id = p_id
  returning * into v;
  return v;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'reserve_ai_call(uuid, text)', 'release_ai_call(uuid)',
    'save_photo_analysis(uuid, uuid, text, jsonb, text, text)', 'set_analysis_verdict(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
