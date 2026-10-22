begin;
select no_plan();

select has_function('public','editor_list_club_revisions',array[]::text[],'editor revision list RPC exists');
select has_function('public','editor_read_club_revision',array['uuid'],'editor revision read RPC exists');
select has_function('public','editor_create_club_draft',array['uuid','jsonb','text','integer'],'typed draft creation RPC exists');
select has_function('public','editor_save_club_draft',array['uuid','integer','jsonb','text'],'optimistic save RPC exists');
select has_function('public','editor_submit_club_revision',array['uuid','integer'],'submit RPC exists');
select has_function('public','editor_reopen_club_revision',array['uuid','integer'],'reopen RPC exists');
select has_function('public','admin_record_club_verification',array['uuid','integer','text','text'],'admin verification RPC exists');
select has_function('public','admin_reject_club_revision',array['uuid','integer','text'],'admin rejection RPC exists');
select has_function('public','admin_publish_club_revision',array['uuid','integer','integer'],'transactional publish RPC exists');
select has_function('public','admin_set_club_visibility',array['uuid','integer','text'],'unpublish/archive RPC exists');
select ok(not has_schema_privilege('authenticated','private','USAGE'),'authenticated API clients cannot access private schema');
select ok(not has_table_privilege('authenticated','private.content_revisions','SELECT'),'authenticated clients cannot read revisions directly');
select ok(not has_table_privilege('authenticated','private.content_evidence','SELECT'),'authenticated clients cannot read evidence directly');
select ok(not has_table_privilege('authenticated','public.clubs','UPDATE'),'authenticated clients cannot write public snapshots directly');
select ok(not has_function_privilege('anon','public.editor_list_club_revisions()','EXECUTE'),'anonymous users cannot list private revisions');
select ok(not has_function_privilege('service_role','public.admin_publish_club_revision(uuid,integer,integer)','EXECUTE'),'secret service role is not an editorial client');
select ok(has_function_privilege('authenticated','public.editor_create_club_draft(uuid,jsonb,text,integer)','EXECUTE'),'authenticated session can call scoped draft RPC');
select ok((select not rolcanlogin and rolbypassrls from pg_roles where rolname='rdta_editorial_rpc_owner'),'isolated non-login RPC owner can apply authorized public snapshots');

insert into auth.users (id,email,aud,role,email_confirmed_at) values
 ('a7000000-0000-4000-8000-000000000001','workflow-admin@example.invalid','authenticated','authenticated',now()),
 ('a7000000-0000-4000-8000-000000000002','workflow-editor@example.invalid','authenticated','authenticated',now()),
 ('a7000000-0000-4000-8000-000000000003','workflow-member@example.invalid','authenticated','authenticated',now()),
 ('a7000000-0000-4000-8000-000000000004','workflow-inactive@example.invalid','authenticated','authenticated',now());
insert into private.staff_accounts(auth_user_id,display_name,role,is_active,revoked_at) values
 ('a7000000-0000-4000-8000-000000000001','Workflow Admin','admin',true,null),
 ('a7000000-0000-4000-8000-000000000002','Workflow Editor','editor',true,null),
 ('a7000000-0000-4000-8000-000000000004','Inactive Workflow Admin','admin',false,now());

create temporary table workflow_fixture(payload jsonb);
grant select on workflow_fixture to authenticated;
insert into workflow_fixture values ('{"kind":"club","schema_version":1,"name":"Changed private draft","slug":"sample-club","locality_id":"10000000-0000-4000-8000-000000000001","address":"Approved synthetic test address","phone_e164":"+15555550100","whatsapp_e164":null,"email_public":"club@example.invalid","directions_url":null,"description":"Private revision test","joining_instructions":null,"schedule":{"monday":["18:00-19:30"]},"eligibility_text":null,"coach_summary":null,"cover_media_id":null,"club_state":"active","last_verified_on":"2026-10-12"}'::jsonb);
update public.clubs set is_archived=false where id='30000000-0000-4000-8000-000000000003';

set local role anon;
select throws_ok($$select public.editor_list_club_revisions()$$,'42501', null::text, 'anonymous call is denied');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000002',true);
select throws_ok($$select public.editor_list_club_revisions()$$,'42501', null::text, 'AAL1 editor is denied');
select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000003',true);
select throws_ok($$select public.editor_list_club_revisions()$$,'42501', null::text, 'ordinary authenticated user is denied');
select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000004',true);
select throws_ok($$select public.editor_list_club_revisions()$$,'42501', null::text, 'inactive staff member is denied');

select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000002',true);
select throws_ok($$select public.editor_create_club_draft(null,jsonb_set((select payload from workflow_fixture),'{schedule}','{"monday":["unsafe text"]}'::jsonb),null,null)$$,'22023', null::text, 'malformed schedule payload is rejected by the database validator');
select throws_ok($$select public.editor_create_club_draft(null,(select payload from workflow_fixture),'Editor must not set private owner',null)$$,'42501', null::text, 'editor cannot set a private fact-owner identity');
select throws_ok($$select public.editor_create_club_draft('30000000-0000-4000-8000-000000000001',(select payload from workflow_fixture),null,0)$$,'40001', null::text, 'draft creation checks the expected public base version');
select set_config('test.duplicate_slug_draft',(public.editor_create_club_draft(null,(select payload from workflow_fixture),null,null)->>'id'),true);
select throws_ok(format('select public.editor_submit_club_revision(%L::uuid,1)',current_setting('test.duplicate_slug_draft')),'23505', null::text, 'submitting a duplicate club slug is rejected');
select lives_ok(format('select public.editor_save_club_draft(%L::uuid,1,jsonb_set((select payload from workflow_fixture),''{slug}'',''"unused-duplicate-check"''::jsonb),null)',current_setting('test.duplicate_slug_draft')),'duplicate-slug test draft can be corrected after the rejected submission');
select set_config('test.revision_id',(public.editor_create_club_draft('30000000-0000-4000-8000-000000000001',(select payload from workflow_fixture),null,1)->>'id'),true);
select is(public.editor_create_club_draft('30000000-0000-4000-8000-000000000001',(select payload from workflow_fixture),null,1)->>'id',current_setting('test.revision_id'),'repeated creation reuses the single existing open revision');
select is((select name from public.clubs where id='30000000-0000-4000-8000-000000000001'),'Sample Club (local test data)'::text,'draft creation leaves public snapshot unchanged');
select set_config('test.revision_version',public.editor_save_club_draft(current_setting('test.revision_id')::uuid,1,(select payload from workflow_fixture),null)::text,true);
select throws_ok(format('select public.editor_save_club_draft(%L::uuid,1,(select payload from workflow_fixture),null)',current_setting('test.revision_id')),'40001', null::text, 'stale editor save reports a conflict');
select set_config('test.revision_version',public.editor_submit_club_revision(current_setting('test.revision_id')::uuid,current_setting('test.revision_version')::int)::text,true);
select is((select name from public.clubs where id='30000000-0000-4000-8000-000000000001'),'Sample Club (local test data)'::text,'submission leaves live data unchanged');
select throws_ok(format('select public.editor_save_club_draft(%L::uuid,%s,(select payload from workflow_fixture),null)',current_setting('test.revision_id'),current_setting('test.revision_version')),'55000', null::text, 'submitted revisions remain frozen');
select throws_ok(format('select public.admin_publish_club_revision(%L::uuid,%s,1)',current_setting('test.revision_id'),current_setting('test.revision_version')),'42501', null::text, 'editor cannot publish even with AAL2');
select throws_ok(format('select public.admin_read_club_review(%L::uuid)',current_setting('test.revision_id')),'42501', null::text, 'editor cannot read detailed verification evidence');
select ok((public.editor_read_club_revision(current_setting('test.revision_id')::uuid) ? 'approval_state') and not (public.editor_read_club_revision(current_setting('test.revision_id')::uuid) ? 'evidence'),'editor receives approval state only, not private evidence');
select throws_ok($$update public.clubs set name='Unauthorized direct write' where id='30000000-0000-4000-8000-000000000001'$$,'42501', null::text, 'editor cannot directly alter public snapshot');

select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
select throws_ok(format('select public.admin_publish_club_revision(%L::uuid,%s,1)',current_setting('test.revision_id'),current_setting('test.revision_version')),'23514', null::text, 'unverified submitted revision cannot publish');
select is((select name from public.clubs where id='30000000-0000-4000-8000-000000000001'),'Sample Club (local test data)'::text,'failed publication leaves snapshot unchanged');
select lives_ok(format('select public.admin_record_club_review(%L::uuid,%s,%L,%L,%L,%L,%L,null)',current_setting('test.revision_id'),current_setting('test.revision_version'),'Synthetic local fact owner','Association confirmed current training facts','Local test call','approved','approved'),'admin records revision-bound facts and both permissions');
select lives_ok(format('select public.admin_record_club_review(%L::uuid,%s,%L,%L,null,%L,%L,null)',current_setting('test.revision_id'),current_setting('test.revision_version'),'Synthetic local fact owner','Administrator revoked contact permission','denied','approved'),'administrator permission changes are recorded as a new private review event');
select throws_ok(format('select public.admin_publish_club_revision(%L::uuid,%s,1)',current_setting('test.revision_id'),current_setting('test.revision_version')),'23514', null::text, 'latest denied contact permission blocks publication');
select lives_ok(format('select public.admin_record_club_review(%L::uuid,%s,%L,%L,%L,%L,%L,null)',current_setting('test.revision_id'),current_setting('test.revision_version'),'Synthetic local fact owner','Association confirmed current training facts','Local test call','approved','approved'),'administrator can record renewed permission approval');

reset role;
select is((select count(*) from private.audit_events where revision_id=current_setting('test.revision_id')::uuid and action='publish'),0::bigint,'failed publication leaves no partial history entry');
create function public.workflow_test_fail_publish_audit() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.action='publish' and new.revision_id=pg_catalog.current_setting('test.fail_publish_revision',true)::uuid then
    raise exception using errcode='23514',message='test-only audit failure after snapshot update';
  end if;
  return new;
end; $$;
grant execute on function public.workflow_test_fail_publish_audit() to rdta_editorial_rpc_owner;
create trigger workflow_test_fail_publish before insert on private.audit_events for each row execute function public.workflow_test_fail_publish_audit();
set local role authenticated;
select set_config('test.fail_publish_revision',current_setting('test.revision_id'),true);
select throws_ok(format('select public.admin_publish_club_revision(%L::uuid,%s,1)',current_setting('test.revision_id'),current_setting('test.revision_version')),'23514', null::text, 'an audit failure after snapshot writes aborts the transaction');
select is((select name from public.clubs where id='30000000-0000-4000-8000-000000000001'),'Sample Club (local test data)'::text,'snapshot update rolls back when final audit insert fails');
reset role;
select is((select current_public_version from private.content_entities where id='30000000-0000-4000-8000-000000000001'),1,'registry version rolls back with failed publication');
select is((select count(*) from private.audit_events where revision_id=current_setting('test.revision_id')::uuid and action='publish'),0::bigint,'failed final audit leaves no partial revision history');
drop trigger workflow_test_fail_publish on private.audit_events;
drop function public.workflow_test_fail_publish_audit();

set local role authenticated;
select set_config('test.publish_result',(public.admin_publish_club_revision(current_setting('test.revision_id')::uuid,current_setting('test.revision_version')::int,1))::text,true);
select is((current_setting('test.publish_result')::jsonb->>'public_version')::integer,2,'publication increments public version exactly once');
select is((select name from public.clubs where id='30000000-0000-4000-8000-000000000001'),'Changed private draft'::text,'publication atomically replaces public snapshot');
select ok(not ((select public.search_public_clubs('Changed private draft',null,1,24)->'items'->0) ? 'fact_owner'),'public result omits private fact owner');
select throws_ok(format('select public.editor_reopen_club_revision(%L::uuid,%s)',current_setting('test.revision_id'),current_setting('test.revision_version')),'55000', null::text, 'published revision cannot be reopened or changed');
reset role;
select is((select current_public_version from private.content_entities where id='30000000-0000-4000-8000-000000000001'),2,'publication updates private version registry');
select is((select count(*) from private.audit_events where revision_id=current_setting('test.revision_id')::uuid and action='publish'),1::bigint,'publication creates one audit event');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000002',true);
select set_config('test.second_revision',(public.editor_create_club_draft('30000000-0000-4000-8000-000000000001',(select payload from workflow_fixture),null,2)->>'id'),true);
select set_config('test.second_version',public.editor_submit_club_revision(current_setting('test.second_revision')::uuid,1)::text,true);
select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
select set_config('test.second_version',public.admin_reject_club_revision(current_setting('test.second_revision')::uuid,current_setting('test.second_version')::int,'Please confirm the current address.')::text,true);
reset role;
select is((select count(*) from private.audit_events where revision_id=current_setting('test.second_revision')::uuid and action='reject'),1::bigint,'rejection is recorded in decision audit');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000002',true);
select set_config('test.second_version',public.editor_reopen_club_revision(current_setting('test.second_revision')::uuid,current_setting('test.second_version')::int)::text,true);
select is((public.editor_read_club_revision(current_setting('test.second_revision')::uuid)->>'state'),'draft'::text,'editor can reopen rejected revision as a draft');
select set_config('test.second_version',public.editor_submit_club_revision(current_setting('test.second_revision')::uuid,current_setting('test.second_version')::int)::text,true);
select set_config('request.jwt.claims','{"sub":"a7000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
select lives_ok(format('select public.admin_record_club_review(%L::uuid,%s,%L,%L,null,%L,%L,null)',current_setting('test.second_revision'),current_setting('test.second_version'),'Synthetic local fact owner','Confirmed again after changes','approved','approved'),'reopened content requires fresh revision-bound fact and permission approval');
select lives_ok($$select public.admin_set_club_visibility('30000000-0000-4000-8000-000000000001',2,'unpublish')$$,'administrator can unpublish a live club');
select is((select count(*) from public.clubs where id='30000000-0000-4000-8000-000000000001'),0::bigint,'RLS removes unpublished snapshot from authenticated public reads');
select throws_ok(format('select public.admin_publish_club_revision(%L::uuid,%s,2)',current_setting('test.second_revision'),current_setting('test.second_version')),'40001', null::text, 'visibility change makes outstanding revision base stale');
reset role;
set local role anon;
select is((select count(*) from public.clubs where id='30000000-0000-4000-8000-000000000001'),0::bigint,'anonymous visitors cannot read an unpublished detail');
reset role;
set local role authenticated;
select lives_ok($$select public.admin_set_club_visibility('30000000-0000-4000-8000-000000000003',1,'archive')$$,'administrator can archive a club independently from its activity status');
select is((select public_version from public.clubs where id='30000000-0000-4000-8000-000000000003'),2,'archive advances public version and keeps historical snapshot');
select ok(not exists(select 1 from public.clubs where id='30000000-0000-4000-8000-000000000003' and publication_state='published' and is_archived=false),'archived record is hidden under current public route policy');

reset role;
select is((select changed_fields->>'reason' from private.audit_events where revision_id=current_setting('test.second_revision')::uuid and action='reject' limit 1),'Please confirm the current address.','rejection reason is preserved in private audit history after reopening');
select * from finish();
rollback;
