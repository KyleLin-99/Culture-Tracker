-- Photo timeline: photo entries (apply_photo / remove_photo), the per-lab limit,
-- history protection, and the private storage bucket's access rules.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'viewer@example.com');

create schema tests;
grant usage on schema tests to authenticated;
create function tests.sign_in(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create table tests.v (k text primary key, val text);
grant all on tests.v to authenticated;
grant execute on all functions in schema tests to authenticated;

-- Lab A (user A owns it, user C is a viewer) and lab B (user B).
set local role authenticated;
select tests.sign_in('00000000-0000-0000-0000-00000000000a');
insert into tests.v values ('a', public.create_account('Lab A', 'KL')::text);
select tests.sign_in('00000000-0000-0000-0000-00000000000b');
insert into tests.v values ('b', public.create_account('Lab B', 'BB')::text);

reset role;
insert into public.members (account_id, user_id, role, initials)
values ((select val::uuid from tests.v where k = 'a'), '00000000-0000-0000-0000-00000000000c', 'viewer', 'VV');
set local role authenticated;

select tests.sign_in('00000000-0000-0000-0000-00000000000a');
insert into public.strains (id, account_id, name)
values ('10000000-0000-0000-0000-000000000001', (select val::uuid from tests.v where k = 'a'), 'Blue Oyster');
insert into public.items (id, account_id, strain_id, kind, medium, origin_prefix)
values ('20000000-0000-0000-0000-000000000001', (select val::uuid from tests.v where k = 'a'),
        '10000000-0000-0000-0000-000000000001', 'origin', 'spore_print', 'S');
insert into public.events (id, account_id, item_id, type, note)
values ('30000000-0000-0000-0000-000000000009', (select val::uuid from tests.v where k = 'a'),
        '20000000-0000-0000-0000-000000000001', 'note', 'a note');

-- ---------------------------------------------------------------------------
-- Saving a photo entry
-- ---------------------------------------------------------------------------

select is(
  (public.apply_photo('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
     (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000001.jpg', '  day 5  ')).type,
  'photo', 'apply_photo saves a photo entry');
select is((select note from public.events where id = '40000000-0000-0000-0000-000000000001'), 'day 5', 'its caption is trimmed');
select is(
  (public.apply_photo('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
     (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000001.jpg')).id,
  '40000000-0000-0000-0000-000000000001'::uuid, 'sending it again is harmless');
select is((select count(*)::int from public.events where type = 'photo'), 1, '... and makes no second entry');

select throws_ok(
  $$ select public.apply_photo('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'elsewhere/x.jpg') $$,
  '22023', 'That photo isn''t stored in this lab''s folder', 'a key outside the lab''s folder is refused');
select throws_ok(
  format($$ select public.apply_photo('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', %L) $$,
         (select val from tests.v where k = 'b') || '/40000000-0000-0000-0000-000000000002.jpg'),
  '22023', 'That photo isn''t stored in this lab''s folder', 'another lab''s folder is refused');
select throws_ok(
  $$ select public.apply_photo('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-0000000000ff', 'x/y.jpg') $$,
  'P0002', 'Item not found', 'an unknown culture is refused');

-- ---------------------------------------------------------------------------
-- History protection
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ update public.events set photo_key = 'other.jpg' where type = 'photo' $$,
  'P0001', 'History entries can''t be moved, retyped or redated', 'a photo can''t point at a different file');
select throws_ok(
  $$ update public.events set note = 'changed' where type = 'photo' $$,
  'P0001', 'Only notes can be edited or removed', 'a photo''s caption is fixed once saved');
select throws_ok(
  $$ select public.remove_photo('30000000-0000-0000-0000-000000000009') $$,
  'P0001', 'Only photos can be removed this way', 'remove_photo refuses other entries');

-- ---------------------------------------------------------------------------
-- Removing
-- ---------------------------------------------------------------------------

select isnt((public.remove_photo('40000000-0000-0000-0000-000000000001')).deleted_at, null, 'a photo can be removed');
insert into tests.v values ('removed_at', (select deleted_at::text from public.events where id = '40000000-0000-0000-0000-000000000001'));
select is((select deleted_at::text from public.remove_photo('40000000-0000-0000-0000-000000000001')),
  (select val from tests.v where k = 'removed_at'), 'removing it again keeps the first removal time');

select tests.sign_in('00000000-0000-0000-0000-00000000000b');
select throws_ok(
  $$ select public.remove_photo('40000000-0000-0000-0000-000000000001') $$,
  'P0002', 'Photo not found', 'another lab can''t see or remove it');

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------

select tests.sign_in('00000000-0000-0000-0000-00000000000c');
select throws_ok(
  format($$ select public.apply_photo('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', %L) $$,
         (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000003.jpg'),
  '42501', null, 'a viewer can''t add photos');

select tests.sign_in('00000000-0000-0000-0000-00000000000a');
select throws_ok($$ select public.apply_photo('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'x') $$,
  '22023', null, 'the folder rule applies to owners too');

-- ---------------------------------------------------------------------------
-- The per-lab limit (removed photos don't count)
-- ---------------------------------------------------------------------------

reset role;
update public.plan_limits set value = 1 where tier = 'standard' and limit_key = 'photos';
set local role authenticated;
select tests.sign_in('00000000-0000-0000-0000-00000000000a');

select lives_ok(
  format($$ select public.apply_photo('40000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', %L) $$,
         (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000004.jpg'),
  'a removed photo doesn''t count toward the limit');
select throws_ok(
  format($$ select public.apply_photo('40000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000001', %L) $$,
         (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000005.jpg'),
  'LM001', 'limit_reached:photos:1', 'the next one is stopped at the plan limit');

-- ---------------------------------------------------------------------------
-- Storage: the private bucket follows lab membership
-- ---------------------------------------------------------------------------

-- Storage hides its bucket list from app users, so look as the admin.
reset role;
select is((select public from storage.buckets where id = 'culture-photos'), false, 'the photo bucket is private');
set local role authenticated;
select tests.sign_in('00000000-0000-0000-0000-00000000000a');
select is(private.photo_account((select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000004.jpg'),
  (select val::uuid from tests.v where k = 'a'), 'the lab is read from the file path');
select is(private.photo_account('not-a-lab/x.jpg'), null, 'a path that doesn''t start with a lab id belongs to nobody');

select lives_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('culture-photos', %L) $$,
         (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000004.jpg'),
  'an owner can add a file in their lab''s folder');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('culture-photos', %L) $$,
         (select val from tests.v where k = 'b') || '/40000000-0000-0000-0000-000000000006.jpg'),
  '42501', null, '... but not in another lab''s folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('culture-photos', 'loose-file.jpg') $$,
  '42501', null, '... or outside any lab folder');

select tests.sign_in('00000000-0000-0000-0000-00000000000c');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('culture-photos', %L) $$,
         (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000007.jpg'),
  '42501', null, 'a viewer can''t add files');
select is((select count(*)::int from storage.objects where bucket_id = 'culture-photos'), 1, 'a viewer can read the lab''s files');

select tests.sign_in('00000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from storage.objects where bucket_id = 'culture-photos'), 0, 'another lab can''t see them');

select * from finish();
rollback;
