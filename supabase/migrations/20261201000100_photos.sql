-- Photo timeline (feature flag `photos`, off by default).
--
-- A photo is a history entry (events.type = 'photo') whose photo_key points at a
-- file in the private `culture-photos` bucket. Files live at
--   <account_id>/<event_id>.jpg
-- so storage access can follow lab membership exactly like the tables do.
-- Photos can be removed (soft: deleted_at); the rest of the history stays fixed.
-- Removed files are purged later by an Edge Function (the Storage API is the only
-- safe way to delete them), see docs/design/photos.md.

-- ---------------------------------------------------------------------------
-- The feature flag
-- ---------------------------------------------------------------------------

insert into public.feature_flags (key, enabled, early_access_only, description)
values ('photos', false, true, 'Photo timeline on each culture')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Photos per lab (counts photos that haven't been removed)
-- ---------------------------------------------------------------------------

insert into public.plan_limits (tier, limit_key, value) values
  ('standard', 'photos', 300),
  ('paid1',    'photos', 3000),
  ('paid2',    'photos', 20000),
  ('special',  'photos', null);

create or replace function private.enforce_lab_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  k    text := tg_argv[0];
  acct uuid := new.account_id;
  tier text := private.lab_tier(new.account_id);
  used bigint;
begin
  if private.limit_value(tier, k) is null then
    return new;  -- unlimited: skip the count
  end if;
  used := case k
    when 'strains'            then (select count(*) from public.strains where account_id = acct)
    when 'cultures'           then (select count(*) from public.items where account_id = acct)
    when 'batches_and_runs'   then (select count(*) from public.media_batches where account_id = acct)
                                 + (select count(*) from public.sterilization_runs where account_id = acct)
    when 'recipes'            then (select count(*) from public.recipes where account_id = acct)
    when 'active_share_links' then (select count(*) from public.share_links where account_id = acct and revoked_at is null and expires_at > now())
    when 'pending_invites'    then (select count(*) from public.invites where account_id = acct and accepted_at is null and revoked_at is null and expires_at > now())
    when 'members_per_lab'    then (select count(*) from public.members where account_id = acct)
    when 'photos'             then (select count(*) from public.events where account_id = acct and type = 'photo' and deleted_at is null)
  end;
  perform private.check_limit(tier, k, used);
  return new;
end;
$$;

create trigger limit_photos
  before insert on public.events
  for each row when (new.type = 'photo')
  execute function private.enforce_lab_limit('photos');

-- ---------------------------------------------------------------------------
-- History protection: photos can be removed, nothing else about them changes
-- ---------------------------------------------------------------------------

create or replace function private.protect_events()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.account_id <> old.account_id
     or new.item_id <> old.item_id
     or new.type <> old.type
     or new.occurred_at <> old.occurred_at
     or new.photo_key is distinct from old.photo_key
     or new.created_by is distinct from old.created_by then
    raise exception 'History entries can''t be moved, retyped or redated' using errcode = 'P0001';
  end if;
  if old.type <> 'note' and (
       new.note is distinct from old.note
       or new.contam_type is distinct from old.contam_type) then
    raise exception 'Only notes can be edited or removed' using errcode = 'P0001';
  end if;
  if old.type not in ('note', 'photo') and new.deleted_at is distinct from old.deleted_at then
    raise exception 'Only notes and photos can be removed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Saving and removing a photo entry. Both are safe to send twice, so phones can
-- retry them from the outbox. They run as the caller, so RLS limits them to
-- their lab (viewers can't write).
-- ---------------------------------------------------------------------------

create function public.apply_photo(
  p_id          uuid,
  p_item_id     uuid,
  p_photo_key   text,
  p_note        text default null,
  p_occurred_at timestamptz default now()
)
returns public.events
language plpgsql
set search_path = ''
as $$
declare
  v public.events;
  acct uuid;
begin
  select * into v from public.events where id = p_id;
  if found then
    return v;
  end if;

  select i.account_id into acct from public.items i where i.id = p_item_id;
  if acct is null then
    raise exception 'Item not found' using errcode = 'P0002';
  end if;
  -- The file must sit in this lab's folder, named for this entry.
  if p_photo_key is distinct from acct::text || '/' || p_id::text || '.jpg' then
    raise exception 'That photo isn''t stored in this lab''s folder' using errcode = '22023';
  end if;

  insert into public.events (id, account_id, item_id, type, note, photo_key, occurred_at)
  values (p_id, acct, p_item_id, 'photo', nullif(btrim(p_note), ''), p_photo_key, coalesce(p_occurred_at, now()))
  returning * into v;
  return v;
end;
$$;

create function public.remove_photo(p_id uuid)
returns public.events
language plpgsql
set search_path = ''
as $$
declare
  v public.events;
begin
  select * into v from public.events where id = p_id;
  if not found then
    raise exception 'Photo not found' using errcode = 'P0002';
  end if;
  if v.type <> 'photo' then
    raise exception 'Only photos can be removed this way' using errcode = 'P0001';
  end if;
  if v.deleted_at is null then
    update public.events set deleted_at = now() where id = p_id returning * into v;
  end if;
  return v;
end;
$$;

revoke all on function public.apply_photo(uuid, uuid, text, text, timestamptz) from public, anon;
revoke all on function public.remove_photo(uuid) from public, anon;
grant execute on function public.apply_photo(uuid, uuid, text, text, timestamptz) to authenticated;
grant execute on function public.remove_photo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: a private bucket; the first folder is the lab's id.
-- Members read; owners and techs add. Nobody changes or deletes files from the
-- app: replacing a photo means a new entry, and removal is a soft delete.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('culture-photos', 'culture-photos', false, 3145728, array['image/jpeg'])
on conflict (id) do nothing;

-- The lab id in a path, or null when the path doesn't start with one.
create function private.photo_account(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f-]{36}\.jpg$'
    then split_part(p_name, '/', 1)::uuid
  end;
$$;
revoke all on function private.photo_account(text) from public;
grant execute on function private.photo_account(text) to authenticated;

create policy "members read lab photos" on storage.objects for select to authenticated
  using (bucket_id = 'culture-photos' and private.is_member(private.photo_account(name)));

create policy "writers add lab photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'culture-photos' and private.can_write(private.photo_account(name)));
