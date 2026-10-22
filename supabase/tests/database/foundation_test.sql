begin;
select plan(39);

select has_table('public', 'localities', 'localities snapshot table exists');
select has_table('public', 'clubs', 'club snapshot table exists');
select has_table('public', 'events', 'event snapshot table exists');
select has_table('public', 'notices', 'notice snapshot table exists');
select has_table('public', 'achievements', 'achievement snapshot table exists');
select has_table('public', 'media_assets', 'media snapshot table exists');
select has_table('public', 'site_content', 'site content singleton table exists');
select has_table('private', 'content_revisions', 'private revision table exists');
select ok((select relrowsecurity from pg_class where oid = 'public.clubs'::regclass), 'RLS is enabled on public clubs');
select ok((select relrowsecurity from pg_class where oid = 'public.events'::regclass), 'RLS is enabled on public events');
select ok(not has_schema_privilege('anon', 'private', 'USAGE'), 'anonymous role cannot enter private schema');
select ok(not has_schema_privilege('authenticated', 'private', 'USAGE'), 'authenticated role cannot enter private schema');

insert into private.content_entities (id, content_kind) values
  ('91000000-0000-4000-8000-000000000001', 'event'),
  ('91000000-0000-4000-8000-000000000002', 'event'),
  ('92000000-0000-4000-8000-000000000001', 'club'),
  ('92000000-0000-4000-8000-000000000002', 'club'),
  ('92000000-0000-4000-8000-000000000003', 'club'),
  ('93000000-0000-4000-8000-000000000001', 'achievement');

select throws_ok($$insert into private.content_revisions(entity_id, content_kind, payload, revision_number)
  values ('30000000-0000-4000-8000-000000000001', 'event', '{}'::jsonb, 2)$$,
  '23514', null::text, 'revision kind mismatch is rejected');
select throws_ok($$insert into private.content_revisions(entity_id, content_kind, payload, revision_number)
  values ('30000000-0000-4000-8000-000000000001', 'club', '{"kind":"club","schema_version":1,"private_note":"not allowed"}'::jsonb, 3)$$,
  '23514', null::text, 'revision payload only accepts bounded kind-specific keys');
select throws_ok($$insert into private.content_evidence(entity_id, revision_id, evidence_kind, source_summary)
  values ('40000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'source', 'wrong entity')$$,
  '23514', null::text, 'evidence cannot point at another entity revision');
select throws_ok($$insert into private.content_revisions(entity_id, content_kind, payload, revision_number, revision_state)
  values ('30000000-0000-4000-8000-000000000001', 'club', '{"kind":"club","schema_version":1,"name":"duplicate open draft"}'::jsonb, 2, 'draft')$$,
  '23505', null::text, 'only one open draft or submitted revision is allowed');
select throws_ok($$insert into public.clubs(id, name, slug, locality_id, address, club_state, last_verified_on)
  values ('92000000-0000-4000-8000-000000000003', 'Duplicate slug', 'sample-club', '10000000-0000-4000-8000-000000000001', 'a', 'inactive', date '2026-01-01')$$,
  '23505', null::text, 'normalized unique club slugs are enforced');
select throws_ok($$insert into public.events(id, title, slug, summary, body, event_type, date_mode, starts_at, start_on, venue)
  values ('91000000-0000-4000-8000-000000000001', 'Bad mode', 'bad-mode', 's', 'b', 'training', 'timed', null, date '2030-01-01', 'v')$$,
  '23514', null::text, 'timed and all-day date fields cannot be mixed or omitted');
select throws_ok($$insert into public.clubs(id, name, slug, locality_id, address, phone_e164, club_state, last_verified_on)
  values ('92000000-0000-4000-8000-000000000001', 'Bad phone', 'bad-phone', '10000000-0000-4000-8000-000000000001', 'a', '123', 'active', date '2026-01-01')$$,
  '23514', null::text, 'phone numbers must use the accepted international structure');
select throws_ok($$insert into public.clubs(id, name, slug, locality_id, address, club_state, last_verified_on, publication_state, published_at)
  values ('92000000-0000-4000-8000-000000000002', 'No contact', 'no-contact', '10000000-0000-4000-8000-000000000001', 'a', 'active', date '2026-01-01', 'published', now())$$,
  '23514', null::text, 'published active clubs require an approved public contact');
select throws_ok($$insert into public.achievements(id, title, slug, subject_type, approved_subject_name, event_name, date_precision, event_date, event_year, category, result)
  values ('93000000-0000-4000-8000-000000000001', 'Bad date', 'bad-date', 'team', null, 'event', 'year_only', date '2025-01-01', 2025, 'cat', 'result')$$,
  '23514', null::text, 'achievement exact date and year-only precision are exclusive');
select throws_ok($$insert into public.events(id, title, slug, summary, body, event_type, date_mode, starts_at, ends_at, venue, registration_deadline_at)
  values ('91000000-0000-4000-8000-000000000002', 'Bad deadline', 'bad-deadline', 's', 'b', 'training', 'timed', '2030-01-01 10:00+05:30', '2030-01-01 11:00+05:30', 'v', '2030-01-01 10:01+05:30')$$,
  '23514', null::text, 'registration deadline cannot be later than event start');

set local role anon;
select is((select count(*) from public.localities), 1::bigint, 'anonymous sees only enabled locality rows');
select is((select count(*) from public.clubs), 2::bigint, 'anonymous sees only published clubs');
select is((select count(*) from public.clubs where is_archived), 1::bigint, 'published archived club remains readable by detail URL');
select is((select count(*) from public.events), 3::bigint, 'published cancelled and postponed events remain visible');
select is((select count(*) from public.notices), 1::bigint, 'anonymous sees published notices');
select is((select count(*) from public.media_assets), 1::bigint, 'anonymous sees published media metadata only');
select is((select count(*) from public.achievements), 0::bigint, 'unpublished achievement is not readable');
select is((select count(*) from public.site_content), 0::bigint, 'unpublished site content is not readable');
select throws_ok($$insert into public.clubs(id, name, slug, locality_id, address, club_state, last_verified_on)
  values ('90000000-0000-4000-8000-000000000001', 'Blocked', 'blocked', '10000000-0000-4000-8000-000000000001', 'a', 'inactive', date '2026-01-01')$$,
  '42501', null::text, 'anonymous cannot insert snapshots');
select throws_ok($$update public.clubs set name = 'Tampered' where id = '30000000-0000-4000-8000-000000000001'$$,
  '42501', null::text, 'anonymous cannot update snapshots');
select throws_ok($$select * from private.content_evidence$$, '42501', null::text, 'anonymous cannot read private evidence');
reset role;
select is((select count(*) from public.clubs where name = 'Sample Club (local test data)'), 1::bigint,
  'denied anonymous operations left public data unchanged');

set local role authenticated;
select is((select count(*) from public.clubs), 2::bigint, 'ordinary authenticated user sees only published club snapshots');
select throws_ok($$select * from private.content_revisions$$, '42501', null::text, 'ordinary authenticated user cannot read revisions');
select throws_ok($$insert into public.events(id, title, slug, summary, body, event_type, date_mode, starts_at, venue)
  values ('91000000-0000-4000-8000-000000000002', 'Blocked', 'blocked-auth', 's', 'b', 'training', 'timed', '2030-01-01 10:00+05:30', 'v')$$,
  '42501', null::text, 'ordinary authenticated user cannot insert snapshots');
select throws_ok($$delete from public.events where id = '40000000-0000-4000-8000-000000000001'$$,
  '42501', null::text, 'authenticated user cannot delete snapshots');
reset role;
select is((select count(*) from public.events), 4::bigint, 'denied authenticated operations left event snapshots unchanged');

select * from finish();
rollback;
