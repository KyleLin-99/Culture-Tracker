-- AI suggestions: the flag, the daily cap, who may save and answer a suggestion.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'viewer@example.com');

create schema tests;
grant usage on schema tests to authenticated, anon;
create function tests.sign_in(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create table tests.v (k text primary key, val text);
grant all on tests.v to authenticated;
grant execute on all functions in schema tests to authenticated, anon;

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
insert into public.events (id, account_id, item_id, type, photo_key)
values ('40000000-0000-0000-0000-000000000001', (select val::uuid from tests.v where k = 'a'),
        '20000000-0000-0000-0000-000000000001', 'photo',
        (select val from tests.v where k = 'a') || '/40000000-0000-0000-0000-000000000001.jpg');
insert into public.events (id, account_id, item_id, type, note)
values ('30000000-0000-0000-0000-000000000001', (select val::uuid from tests.v where k = 'a'),
        '20000000-0000-0000-0000-000000000001', 'note', 'not a photo');

-- ---------------------------------------------------------------------------
-- The flag
-- ---------------------------------------------------------------------------

select is((select enabled from public.feature_flags where key = 'ai_contamination'), false, 'the feature starts off');
select throws_ok($$ select public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'contamination') $$,
  'P0001', 'This feature isn''t turned on for your account', 'a call is refused while the flag is off');

reset role;
update public.feature_flags set enabled = true where key = 'ai_contamination';  -- early access only
set local role authenticated;
select tests.sign_in('00000000-0000-0000-0000-00000000000a');
select throws_ok($$ select public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'contamination') $$,
  'P0001', 'This feature isn''t turned on for your account', 'early-access-only: a person without early access is refused');

reset role;
update public.profiles set early_access = true;
set local role authenticated;
select tests.sign_in('00000000-0000-0000-0000-00000000000a');
select isnt(public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'contamination'), null, 'with early access the call is allowed');
select throws_ok($$ select public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'bogus') $$,
  '22023', 'Unknown kind of AI call', 'an unknown kind is refused');
select throws_ok($$ select public.reserve_ai_call((select val::uuid from tests.v where k = 'b'), 'contamination') $$,
  '42501', null, 'a call can''t be made for a lab you can''t write in');

select tests.sign_in('00000000-0000-0000-0000-00000000000c');
select throws_ok($$ select public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'contamination') $$,
  '42501', 'Viewers can''t change this lab', 'a viewer can''t make a call');

-- ---------------------------------------------------------------------------
-- The daily cap
-- ---------------------------------------------------------------------------

reset role;
update public.plan_limits set value = 2 where tier = 'standard' and limit_key = 'ai_calls_per_day';
set local role authenticated;
select tests.sign_in('00000000-0000-0000-0000-00000000000a');
-- one call already counted above
insert into tests.v values ('call2', public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'contamination')::text);
select throws_ok($$ select public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'contamination') $$,
  'LM001', 'limit_reached:ai_calls_per_day:2', 'the third call today is stopped at the plan''s cap');
select is((select count(*)::int from public.ai_usage), 2, 'a person sees their own usage');

select public.release_ai_call((select val::uuid from tests.v where k = 'call2'));
select is((select count(*)::int from public.ai_usage), 1, 'a call that failed is given back');
select lives_ok($$ select public.reserve_ai_call((select val::uuid from tests.v where k = 'a'), 'contamination') $$,
  '... which frees room under the cap');

select tests.sign_in('00000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.ai_usage), 0, 'nobody sees another person''s usage');

-- ---------------------------------------------------------------------------
-- Saving and answering a suggestion
-- ---------------------------------------------------------------------------

select tests.sign_in('00000000-0000-0000-0000-00000000000a');
insert into tests.v values ('an', (public.save_photo_analysis(
  (select val::uuid from tests.v where k = 'a'), '40000000-0000-0000-0000-000000000001', 'contamination',
  '{"contaminant":"trichoderma","confidence":0.7}', 'claude-test', 'v1')).id::text);
select is((select result ->> 'contaminant' from public.photo_analyses), 'trichoderma', 'a suggestion for a photo is saved');
select throws_ok($$ select public.save_photo_analysis((select val::uuid from tests.v where k = 'a'),
  '30000000-0000-0000-0000-000000000001', 'contamination', '{}', 'm', 'v1') $$,
  'P0002', 'Photo not found', 'only photos can have suggestions');
select throws_ok($$ insert into public.photo_analyses (account_id, event_id, kind, result, model, prompt_version)
  values ((select val::uuid from tests.v where k = 'a'), '40000000-0000-0000-0000-000000000001', 'contamination', '{}', 'm', 'v1') $$,
  '42501', null, 'suggestions can''t be written directly');

select tests.sign_in('00000000-0000-0000-0000-00000000000b');
select throws_ok($$ select public.set_analysis_verdict((select val::uuid from tests.v where k = 'an'), 'confirmed') $$,
  'P0002', 'Suggestion not found', 'another lab can''t see or answer it');

select tests.sign_in('00000000-0000-0000-0000-00000000000c');
select is((select count(*)::int from public.photo_analyses), 1, 'a viewer can read it');
select throws_ok($$ select public.set_analysis_verdict((select val::uuid from tests.v where k = 'an'), 'confirmed') $$,
  '42501', 'Viewers can''t change this lab', 'a viewer can''t answer it');

select tests.sign_in('00000000-0000-0000-0000-00000000000a');
select is((public.set_analysis_verdict((select val::uuid from tests.v where k = 'an'), 'confirmed')).verdict, 'confirmed', 'an owner confirms it');
select is((public.set_analysis_verdict((select val::uuid from tests.v where k = 'an'), 'confirmed')).verdict, 'confirmed', 'confirming again is harmless');
select throws_ok($$ select public.set_analysis_verdict((select val::uuid from tests.v where k = 'an'), 'rejected') $$,
  'P0001', 'This suggestion was already answered', 'an answer can''t be flipped');

select * from finish();
rollback;
