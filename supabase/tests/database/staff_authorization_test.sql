begin;
select plan(26);

select has_function('public', 'get_my_staff_access', array[]::text[], 'own staff context RPC exists');
select has_function('public', 'admin_list_staff_access', array[]::text[], 'admin staff listing RPC exists');
select has_function('public', 'admin_change_staff_access', array['uuid', 'text', 'boolean'], 'admin staff change RPC exists');
select ok(not has_function_privilege('anon', 'public.get_my_staff_access()', 'execute'), 'anonymous callers cannot read staff context');
select ok(not has_function_privilege('anon', 'public.admin_list_staff_access()', 'execute'), 'anonymous callers cannot list staff');
select ok(not has_function_privilege('anon', 'public.admin_change_staff_access(uuid,text,boolean)', 'execute'), 'anonymous callers cannot change staff');
select ok(not has_function_privilege('service_role', 'public.get_my_staff_access()', 'execute'), 'service role is not an application staff-context client');
select ok(not has_function_privilege('service_role', 'public.admin_list_staff_access()', 'execute'), 'service role is not a staff-list client');
select ok(not has_function_privilege('service_role', 'public.admin_change_staff_access(uuid,text,boolean)', 'execute'), 'service role is not a staff-management client');
select ok(has_function_privilege('authenticated', 'public.get_my_staff_access()', 'execute'), 'signed-in users can request only their own access context');
select ok(has_function_privilege('authenticated', 'public.admin_list_staff_access()', 'execute'), 'admin listing wrapper is callable and enforces admin AAL2 internally');
select ok(has_function_privilege('authenticated', 'public.admin_change_staff_access(uuid,text,boolean)', 'execute'), 'staff change wrapper is callable and enforces admin AAL2 internally');
select ok(not has_schema_privilege('authenticated', 'private', 'USAGE'), 'staff clients still cannot access private schema directly');
select ok((select not rolcanlogin from pg_catalog.pg_roles where rolname = 'rdta_staff_rpc_owner'), 'security definer RPC owner is non-login');
select alike(pg_get_functiondef('public.admin_change_staff_access(uuid,text,boolean)'::regprocedure), '%pg_advisory_xact_lock%', 'last-admin decisions are serialized by transaction lock');

set local role anon;
select throws_ok($$select * from public.get_my_staff_access()$$, '42501', null::text, 'anonymous direct own-context RPC is denied');
reset role;

-- Synthetic IDs and reserved .invalid emails are test-only; no password or real identity is added.
insert into auth.users (id, email, aud, role, email_confirmed_at)
values
  ('a3000000-0000-4000-8000-000000000001', 'staff-admin-one@example.invalid', 'authenticated', 'authenticated', now()),
  ('a3000000-0000-4000-8000-000000000002', 'staff-admin-two@example.invalid', 'authenticated', 'authenticated', now()),
  ('a3000000-0000-4000-8000-000000000003', 'staff-editor@example.invalid', 'authenticated', 'authenticated', now()),
  ('a3000000-0000-4000-8000-000000000004', 'staff-inactive@example.invalid', 'authenticated', 'authenticated', now());

insert into private.staff_accounts (auth_user_id, display_name, role, is_active, revoked_at)
values
  ('a3000000-0000-4000-8000-000000000001', 'Test Admin One', 'admin', true, null),
  ('a3000000-0000-4000-8000-000000000002', 'Test Admin Two', 'admin', true, null),
  ('a3000000-0000-4000-8000-000000000003', 'Test Editor', 'editor', true, null),
  ('a3000000-0000-4000-8000-000000000004', 'Test Inactive Admin', 'admin', false, now());

set local role authenticated;
select throws_ok($$select * from public.get_my_staff_access()$$, '42501', null::text, 'own context rejects an authenticated request without identity claims');
select set_config('request.jwt.claims', '{"sub":"a3000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}', true);
select set_config('request.jwt.claim.sub', 'a3000000-0000-4000-8000-000000000003', true);
select is((select role from public.get_my_staff_access()), 'editor'::text, 'AAL1 account can see only its own onboarding role');
select throws_ok($$select * from public.admin_list_staff_access()$$, '42501', null::text, 'AAL1 administrator listing is denied');
select throws_ok($$select public.admin_change_staff_access('a3000000-0000-4000-8000-000000000001', 'admin', true)$$,
  '42501', null::text, 'editor cannot elevate an account through direct RPC');

select set_config('request.jwt.claims', '{"sub":"a3000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claim.sub', 'a3000000-0000-4000-8000-000000000004', true);
select throws_ok($$select * from public.admin_list_staff_access()$$, '42501', null::text, 'inactive AAL2 administrator is denied');

select set_config('request.jwt.claims', '{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claim.sub', 'a3000000-0000-4000-8000-000000000001', true);
select is((select count(*) from public.admin_list_staff_access()), 4::bigint, 'active AAL2 administrator can list provisioned staff');
select throws_ok($$select public.admin_change_staff_access('a3000000-0000-4000-8000-000000000001', 'editor', true)$$,
  '42501', null::text, 'administrator cannot change own access');
select lives_ok($$select public.admin_change_staff_access('a3000000-0000-4000-8000-000000000003', 'admin', true)$$,
  'administrator can change another provisioned account');
select set_config('request.jwt.claims', '{"sub":"a3000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claim.sub', 'a3000000-0000-4000-8000-000000000003', true);
select is((select role from public.get_my_staff_access()), 'admin'::text, 'own context reflects the authoritative database role');
reset role;
select is((select count(*) from private.audit_events where actor_id = 'a3000000-0000-4000-8000-000000000001' and action = 'staff_change'),
  1::bigint, 'staff role change is recorded without credentials or factor data');

select * from finish();
rollback;
