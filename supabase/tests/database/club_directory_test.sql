begin;
select plan(22);

select has_function('public', 'search_public_clubs', array['text', 'text', 'integer', 'integer'], 'public club search helper exists');
select ok(not (select prosecdef from pg_proc where oid = 'public.search_public_clubs(text,text,integer,integer)'::regprocedure), 'search runs with caller privileges');
select ok(has_function_privilege('anon', 'public.search_public_clubs(text,text,integer,integer)', 'EXECUTE'), 'anonymous callers can search public clubs');

select set_config('rdta.seed_mode','on',true);
insert into private.content_entities (id, content_kind)
select ('a5000000-0000-4000-8000-' || lpad(to_hex(i), 12, '0'))::uuid, 'club'
from generate_series(1, 25) as generated(i);

insert into private.content_entities (id, content_kind)
values ('a6000000-0000-4000-8000-000000000001', 'club');
insert into public.clubs (
  id, name, slug, locality_id, address, club_state,
  last_verified_on, publication_state, published_at
) values (
  'a6000000-0000-4000-8000-000000000001', 'Inactive Directory Test', 'inactive-directory-test',
  '10000000-0000-4000-8000-000000000001', 'Local test address', 'inactive',
  date '2026-10-12', 'published', now()
);

insert into public.clubs (
  id, name, slug, locality_id, address, phone_e164, club_state,
  last_verified_on, publication_state, published_at
)
select
  ('a5000000-0000-4000-8000-' || lpad(to_hex(i), 12, '0'))::uuid,
  'Directory Pagination ' || lpad(i::text, 2, '0'),
  'directory-pagination-' || i,
  '10000000-0000-4000-8000-000000000001',
  'Local test address ' || i,
  '+15555550100',
  'active', date '2026-10-12', 'published', now()
from generate_series(1, 25) as generated(i);

select set_config('rdta.seed_mode','off',true);
set local role anon;
select is((public.search_public_clubs('sAmPlE cLuB', 'sample-locality', 1, 24)->>'totalCount')::integer, 1, 'search trims/case-folds club names and combines locality filters');
select is((public.search_public_clubs('sample locality', null, 1, 24)->>'totalCount')::integer, 26, 'search includes locality labels');
select is((public.search_public_clubs('%', null, 1, 24)->>'totalCount')::integer, 0, 'percent is treated as a literal character, not a wildcard');
select is((public.search_public_clubs('_', null, 1, 24)->>'totalCount')::integer, 0, 'underscore is treated as a literal character, not a wildcard');
select is((public.search_public_clubs(''' OR true --', null, 1, 24)->>'totalCount')::integer, 0, 'filter syntax remains a parameter value');
select is((public.search_public_clubs('Directory Pagination', 'sample-locality', 1, 24)->>'totalCount')::integer, 25, 'directory count covers all filtered published active rows');
select is(jsonb_array_length(public.search_public_clubs('Directory Pagination', 'sample-locality', 1, 24)->'items'), 24, 'database applies the 24-record page bound');
select is(public.search_public_clubs('Directory Pagination', 'sample-locality', 1, 24)->'items'->0->>'name', 'Directory Pagination 01', 'page one follows locality/name/id order');
select is(jsonb_array_length(public.search_public_clubs('Directory Pagination', 'sample-locality', 2, 24)->'items'), 1, 'database returns the single remaining row on page two');
select is(public.search_public_clubs('Directory Pagination', 'sample-locality', 2, 24)->'items'->0->>'name', 'Directory Pagination 25', 'page two is stable and does not repeat page one');
select is((public.search_public_clubs('Inactive Sample Club', null, 1, 24)->>'totalCount')::integer, 0, 'unpublished inactive club is not listed');
select is((public.search_public_clubs('Archived Sample Club', null, 1, 24)->>'totalCount')::integer, 0, 'archived club is not listed');
select ok(not (public.search_public_clubs('Directory Pagination', 'sample-locality', 1, 24)->'items'->0 ? 'fact_owner'), 'directory projection does not expose private fact ownership');
select ok(not (public.search_public_clubs('Directory Pagination', 'sample-locality', 1, 24)->'items'->0 ? 'verification_evidence'), 'directory projection does not expose verification evidence');
select is((public.search_public_clubs('directory pagination', 'disabled-sample-locality', 1, 24)->>'totalCount')::integer, 0, 'disabled locality cannot be used to reveal club cards');
select is((select count(*) from public.clubs where slug = 'inactive-directory-test' and publication_state = 'published' and is_archived = false), 1::bigint, 'published inactive detail remains readable');
select is((public.search_public_clubs('Inactive Directory Test', null, 1, 24)->>'totalCount')::integer, 0, 'published inactive club is omitted from directory listings');
select is((select count(*) from public.clubs where slug = 'inactive-sample-club' and publication_state = 'published' and is_archived = false), 0::bigint, 'unpublished detail slug is inaccessible');
select is((select count(*) from public.clubs where slug = 'archived-sample-club' and publication_state = 'published' and is_archived = false), 0::bigint, 'archived detail slug is inaccessible');

reset role;
select * from finish();
rollback;
