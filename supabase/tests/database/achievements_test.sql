begin;
select no_plan();

select has_function('public','editor_create_achievement_draft',array['uuid','integer','jsonb'],'achievement uses private editorial revisions');
select has_function('public','admin_publish_achievement_revision',array['uuid','integer','integer'],'publication is a narrow administrator RPC');
select has_function('public','search_public_achievements',array['text','integer','integer'],'public achievement browsing is bounded and paginated');
select ok(not has_table_privilege('authenticated','private.content_revisions','SELECT'),'authenticated callers cannot read private revisions');
select ok(not has_table_privilege('authenticated','private.content_evidence','SELECT'),'authenticated callers cannot read private evidence');
select ok(not has_table_privilege('authenticated','public.achievements','UPDATE'),'authenticated callers cannot update public snapshots');
select ok(not has_function_privilege('anon','public.editor_list_achievement_revisions()','EXECUTE'),'anonymous callers cannot list private revisions');
select ok(has_function_privilege('authenticated','public.editor_create_achievement_draft(uuid,integer,jsonb)','EXECUTE'),'signed-in workflow function is available for its database role check');

select ok(private.achievement_payload_is_valid('{"kind":"achievement","schema_version":1,"title":"Result","slug":"result","subject_type":"team","approved_subject_name":null,"event_name":"Verified fixture","date_precision":"year_only","event_date":null,"event_year":2024,"venue":null,"category":"Team","result":"Finalist","description":null,"media_id":null}'::jsonb,true),'year-only date is valid without inventing month/day');
select ok(not private.achievement_payload_is_valid('{"kind":"achievement","schema_version":1,"title":"Result","slug":"result","subject_type":"team","approved_subject_name":null,"event_name":"Fixture","date_precision":"year_only","event_date":"2024-01-01","event_year":2024,"venue":null,"category":"Team","result":"Finalist","description":null,"media_id":null}'::jsonb,true),'validator rejects mixed date precision');
select ok(not private.achievement_payload_is_valid('{"kind":"achievement","schema_version":1,"title":"Result","slug":"result","subject_type":"individual","approved_subject_name":null,"event_name":"Fixture","date_precision":"year_only","event_date":null,"event_year":2024,"venue":null,"category":"Team","result":"Finalist","description":null,"media_id":null}'::jsonb,true),'individual result requires an approved public display name');
select ok(not private.achievement_payload_is_valid('{"kind":"achievement","schema_version":1,"title":"Result","slug":"result","subject_type":"individual","approved_subject_name":"Name","date_of_birth":"2000-01-01","event_name":"Fixture","date_precision":"year_only","event_date":null,"event_year":2024,"venue":null,"category":"Team","result":"Finalist","description":null,"media_id":null}'::jsonb,true),'private identifying keys are rejected from payloads');

insert into auth.users(id,email,aud,role,email_confirmed_at) values
 ('a9100000-0000-4000-8000-000000000001','achievement-admin@example.invalid','authenticated','authenticated',now()),
 ('a9100000-0000-4000-8000-000000000002','achievement-editor@example.invalid','authenticated','authenticated',now());
insert into private.staff_accounts(auth_user_id,display_name,role,is_active,revoked_at) values
 ('a9100000-0000-4000-8000-000000000001','Achievement Admin','admin',true,null),
 ('a9100000-0000-4000-8000-000000000002','Achievement Editor','editor',true,null);
select set_config('test.achievement_payload','{"kind":"achievement","schema_version":1,"title":"Synthetic database result","slug":"synthetic-database-result","subject_type":"team","approved_subject_name":null,"event_name":"Synthetic competition","date_precision":"year_only","event_date":null,"event_year":2090,"venue":null,"category":"Team","result":"Synthetic finalist","description":"Database workflow fixture only.","media_id":null}'::text,true);

set local role anon;
select is((select count(*) from public.achievements where slug='synthetic-database-result'),0::bigint,'anonymous visitors cannot see unpublished revision data');
select throws_ok($$select public.editor_list_achievement_revisions()$$,'42501',null::text,'anonymous visitors cannot list private revisions');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a9100000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000002',true);
select set_config('test.achievement_created',public.editor_create_achievement_draft(null,null,current_setting('test.achievement_payload')::jsonb)::text,true);
select set_config('test.achievement_revision',(current_setting('test.achievement_created')::jsonb->>'id'),true);
select set_config('test.achievement_entity',(current_setting('test.achievement_created')::jsonb->>'entity_id'),true);
select set_config('test.achievement_version',public.editor_submit_achievement_revision(current_setting('test.achievement_revision')::uuid,1)::text,true);
select ok(not exists(select 1 from public.achievements where slug='synthetic-database-result'),'submitted achievement remains separate from public snapshot');
select throws_ok(format('select public.editor_save_achievement_draft(%L::uuid,%s,current_setting(''test.achievement_payload'')::jsonb)',current_setting('test.achievement_revision'),current_setting('test.achievement_version')),'55000',null::text,'submitted revision is frozen');
select lives_ok(format('select public.editor_attach_achievement_evidence(%L::uuid,%s,%L,%L)',current_setting('test.achievement_revision'),current_setting('test.achievement_version'),'Synthetic source attached by editor for rollback testing.','private://fixture/source'),'editor can attach private evidence to the frozen submitted revision');
select throws_ok(format('select public.admin_record_achievement_review(%L::uuid,%s,%L,null,''approved'',''not_applicable'')',current_setting('test.achievement_revision'),current_setting('test.achievement_version'),'Synthetic result checked against a source fixture.'),'42501',null::text,'editor cannot approve verification evidence');

select set_config('request.jwt.claims','{"sub":"a9100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"a9100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select throws_ok(format('select public.admin_record_achievement_review(%L::uuid,%s,%L,null,''approved'',''not_applicable'')',current_setting('test.achievement_revision'),current_setting('test.achievement_version'),'AAL1 must not approve this source.'),'42501',null::text,'administrator approval still requires MFA AAL2');
select set_config('request.jwt.claims','{"sub":"a9100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select ok((public.admin_read_achievement_review(current_setting('test.achievement_revision')::uuid)->'evidence') @> '[{"scope":"achievement_verification","status":"pending","matches_current_revision":true}]'::jsonb,'admin sees revision-bound private source evidence');
select throws_ok(format('select public.admin_publish_achievement_revision(%L::uuid,%s,0)',current_setting('test.achievement_revision'),current_setting('test.achievement_version')),'23514',null::text,'publication requires exact-revision verification');
select lives_ok(format('select public.admin_record_achievement_review(%L::uuid,%s,%L,null,''approved'',''not_applicable'')',current_setting('test.achievement_revision'),current_setting('test.achievement_version'),'Synthetic result source; verified only in rollback fixture.'),'admin verification is bound to exact submitted revision');
select lives_ok(format('select public.admin_publish_achievement_revision(%L::uuid,%s,0)',current_setting('test.achievement_revision'),current_setting('test.achievement_version')),'approved team result publishes transactionally');
select is((select result from public.achievements where slug='synthetic-database-result'),'Synthetic finalist'::text,'public row contains only the approved result fields');
reset role;
select is((select current_public_version from private.content_entities where id=(select id from public.achievements where slug='synthetic-database-result')),1,'publication advances the public version');
select is((select count(*) from private.audit_events where revision_id=current_setting('test.achievement_revision')::uuid and action='achievement_publish'),1::bigint,'publication is audited');

set local role anon;
select is((select count(*) from public.achievements where slug='synthetic-database-result'),1::bigint,'anonymous visitors see approved published achievements');
select ok((public.search_public_achievements(null,1,12)->'items') @> '[{"slug":"synthetic-database-result"}]'::jsonb,'anonymous search returns approved public achievements');
select is(public.search_public_achievements('Team',1,12)->>'totalCount','1','category filter counts only its public category');
select is(jsonb_array_length(public.search_public_achievements(null,1,1)->'items'),1,'public page size is bounded and honored');
select ok(not exists(select 1 from information_schema.columns where table_schema='public' and table_name='achievements' and column_name in ('date_of_birth','school','athlete_contact','permission_reference')),'public table has no private athlete or permission fields');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a9100000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000002',true);
select set_config('test.individual_created',public.editor_create_achievement_draft(null,null,jsonb_set(jsonb_set(jsonb_set(current_setting('test.achievement_payload')::jsonb,'{subject_type}','"individual"'::jsonb),'{approved_subject_name}','"Approved Fixture Name"'::jsonb),'{slug}','"synthetic-individual-result"'::jsonb))::text,true);
select set_config('test.individual_revision',(current_setting('test.individual_created')::jsonb->>'id'),true);
select set_config('test.individual_entity',(current_setting('test.individual_created')::jsonb->>'entity_id'),true);
select set_config('test.individual_version',public.editor_submit_achievement_revision(current_setting('test.individual_revision')::uuid,1)::text,true);
select set_config('request.jwt.claims','{"sub":"a9100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
select lives_ok(format('select public.admin_record_achievement_review(%L::uuid,%s,%L,null,''approved'',''pending'')',current_setting('test.individual_revision'),current_setting('test.individual_version'),'Synthetic individual source for rollback test.'),'individual result may be verified while permission remains pending');
select throws_ok(format('select public.admin_publish_achievement_revision(%L::uuid,%s,0)',current_setting('test.individual_revision'),current_setting('test.individual_version')),'23514',null::text,'individual name cannot publish without approved permission');
select lives_ok(format('select public.admin_record_achievement_review(%L::uuid,%s,%L,null,''approved'',''approved'')',current_setting('test.individual_revision'),current_setting('test.individual_version'),'Synthetic guardian permission recorded only for rollback test.'),'administrator can record exact-revision individual name permission');
select lives_ok(format('select public.admin_publish_achievement_revision(%L::uuid,%s,0)',current_setting('test.individual_revision'),current_setting('test.individual_version')),'individual result publishes after exact-revision verification and permission');
reset role;
set local role anon;
select is((select approved_subject_name from public.achievements where slug='synthetic-individual-result'),'Approved Fixture Name'::text,'only the explicitly approved public display name appears in an individual result');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a9100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a9100000-0000-4000-8000-000000000001',true);
select lives_ok(format('select public.admin_set_achievement_visibility(%L::uuid,1,''archive'')',current_setting('test.achievement_entity')),'admin can archive approved achievement separately from unpublishing');
select is((select is_archived from public.achievements where slug='synthetic-database-result'),true,'archive state is recorded separately');
select lives_ok(format('select public.admin_set_achievement_visibility(%L::uuid,2,''unpublish'')',current_setting('test.achievement_entity')),'admin can unpublish approved achievement');
reset role;
set local role anon;
select is((select count(*) from public.achievements where slug='synthetic-database-result'),0::bigint,'unpublished achievement is no longer readable to anonymous callers');
select ok(not ((public.search_public_achievements(null,1,12)->'items') @> '[{"slug":"synthetic-database-result"}]'::jsonb),'unpublished result is absent from public search');
reset role;

select * from finish();
rollback;
