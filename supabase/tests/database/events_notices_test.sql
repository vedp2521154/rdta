begin;
select no_plan();

select has_function('public','search_public_events',array['text','integer','integer'],'public event list is bounded and paginated in PostgreSQL');
select has_function('public','search_public_notices',array['text','integer','integer'],'public notice list separates current and archive views');
select has_function('public','editor_create_activity_draft',array['text','uuid','integer','jsonb'],'event and notice drafts use typed private revision RPC');
select has_function('public','admin_publish_activity_revision',array['text','uuid','integer','integer'],'activity publication is a transactional administrator RPC');
select ok(not has_function_privilege('anon','public.editor_list_activity_revisions(text)','EXECUTE'),'anonymous users cannot list private activity revisions');
select ok(not has_function_privilege('service_role','public.admin_publish_activity_revision(text,uuid,integer,integer)','EXECUTE'),'service role is not an activity publishing client');
select ok(not has_table_privilege('authenticated','private.content_revisions','SELECT'),'authenticated users cannot read private activity revisions');
select ok(not has_table_privilege('authenticated','public.events','UPDATE'),'authenticated users cannot write event snapshots directly');
select ok(not has_table_privilege('authenticated','public.notices','UPDATE'),'authenticated users cannot write notice snapshots directly');
select ok(has_function_privilege('authenticated','public.editor_create_activity_draft(text,uuid,integer,jsonb)','EXECUTE'),'authenticated editor session can call the role-checked draft RPC');

insert into auth.users(id,email,aud,role,email_confirmed_at) values
 ('a8100000-0000-4000-8000-000000000001','activity-admin@example.invalid','authenticated','authenticated',now()),
 ('a8100000-0000-4000-8000-000000000002','activity-editor@example.invalid','authenticated','authenticated',now());
insert into private.staff_accounts(auth_user_id,display_name,role,is_active,revoked_at) values
 ('a8100000-0000-4000-8000-000000000001','Activity Admin','admin',true,null),
 ('a8100000-0000-4000-8000-000000000002','Activity Editor','editor',true,null);

select set_config('test.event_payload','{"kind":"event","schema_version":1,"title":"Workflow test event","slug":"workflow-test-event","summary":"A synthetic workflow test.","body":"Synthetic test paragraph.","event_type":"test","date_mode":"timed","starts_at":"2090-01-10T10:00:00+05:30","ends_at":null,"start_on":null,"end_on":null,"timezone":"Asia/Kolkata","venue":"Synthetic test venue","address":null,"directions_url":null,"eligibility_text":null,"public_contact":"editor@example.invalid","event_state":"scheduled","status_note":null,"registration_enabled":false,"registration_url":null,"registration_instructions":null,"registration_deadline_at":null,"cover_media_id":null}'::text,true);

set local role anon;
select throws_ok($$select public.editor_list_activity_revisions('event')$$,'42501', null::text, 'anonymous session cannot read private event revisions');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a8100000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a8100000-0000-4000-8000-000000000002',true);
select set_config('test.activity_revision',public.editor_create_activity_draft('event',null,null,current_setting('test.event_payload')::jsonb)->>'id',true);
select throws_ok(format('select public.admin_record_activity_verification(''event'',%L::uuid,1,''Editor cannot verify'',null,''approved'')',current_setting('test.activity_revision')),'42501', null::text, 'editor cannot perform administrator verification');
select set_config('test.activity_version',public.editor_submit_activity_revision('event',current_setting('test.activity_revision')::uuid,1)::text,true);
select throws_ok(format('select public.editor_save_activity_draft(''event'',%L::uuid,%s,current_setting(''test.event_payload'')::jsonb)',current_setting('test.activity_revision'),current_setting('test.activity_version')),'55000', null::text, 'submitted event revision is frozen');
select ok(not exists(select 1 from public.events where slug='workflow-test-event'),'submitting an event does not change its public snapshot');
select is(public.search_public_events('unknown',1,24)->>'group','upcoming','invalid public filters normalize to the safe default');

select set_config('request.jwt.claims','{"sub":"a8100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a8100000-0000-4000-8000-000000000001',true);
select lives_ok(format('select public.admin_record_activity_verification(''event'',%L::uuid,%s,%L,null,''approved'')',current_setting('test.activity_revision'),current_setting('test.activity_version'),'Synthetic database fixture; verified only to exercise the workflow.'),'admin binds approval to the exact submitted revision');
select lives_ok(format('select public.admin_publish_activity_revision(''event'',%L::uuid,%s,0)',current_setting('test.activity_revision'),current_setting('test.activity_version')),'verified submitted event publishes through the transactional RPC');
select is((select title from public.events where slug='workflow-test-event'),'Workflow test event'::text,'public snapshot contains the approved revision');
select is((select publication_state from public.events where slug='workflow-test-event'),'published'::text,'published state changes atomically with the event row');
reset role;
select is((select current_public_version from private.content_entities where content_kind='event' and id=(select id from public.events where slug='workflow-test-event')),1,'entity public version advances with publication');
set local role authenticated;
select ok((public.search_public_events('upcoming',1,24)->'items') @> jsonb_build_array(jsonb_build_object('slug','workflow-test-event')),'public list returns the approved event and not its private draft payload');
select throws_ok(format('select public.admin_publish_activity_revision(''event'',%L::uuid,%s,0)',current_setting('test.activity_revision'),current_setting('test.activity_version')),'55000', null::text, 'published revision cannot be published twice');
reset role;
select is((select count(*) from private.audit_events where revision_id=current_setting('test.activity_revision')::uuid and action='event_publish'),1::bigint,'publication audit record commits with public snapshot');
set local role authenticated;

select set_config('request.jwt.claims','{"sub":"a8100000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a8100000-0000-4000-8000-000000000002',true);
select set_config('test.notice_payload','{"kind":"notice","schema_version":1,"title":"Workflow test notice","slug":"workflow-test-notice","category":"test","summary":"Synthetic notice summary.","body":"Synthetic notice for the database workflow.","issued_on":"2090-01-01","response_deadline_at":"2090-01-20T18:29:00Z","visibility_expires_at":"2090-02-01T18:30:00Z","official_links":[]}'::text,true);
select set_config('test.notice_revision',public.editor_create_activity_draft('notice',null,null,current_setting('test.notice_payload')::jsonb)->>'id',true);
select set_config('test.notice_version',public.editor_submit_activity_revision('notice',current_setting('test.notice_revision')::uuid,1)::text,true);
select set_config('request.jwt.claims','{"sub":"a8100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a8100000-0000-4000-8000-000000000001',true);
select lives_ok(format('select public.admin_record_activity_verification(''notice'',%L::uuid,%s,%L,null,''approved'')',current_setting('test.notice_revision'),current_setting('test.notice_version'),'Synthetic notice verification for database workflow testing.'),'admin verifies the exact submitted notice revision');
select lives_ok(format('select public.admin_publish_activity_revision(''notice'',%L::uuid,%s,0)',current_setting('test.notice_revision'),current_setting('test.notice_version')),'verified submitted notice publishes through the transactional RPC');
select is((select title from public.notices where slug='workflow-test-notice'),'Workflow test notice'::text,'public notice snapshot contains the approved revision');
select ok((select response_deadline_at < visibility_expires_at from public.notices where slug='workflow-test-notice'),'notice response deadline and visibility expiry persist independently');
select ok((public.search_public_notices('current',1,24)->'items') @> jsonb_build_array(jsonb_build_object('slug','workflow-test-notice')),'published, unexpired notice appears in Current');
select lives_ok($$select public.admin_set_activity_visibility('notice','50000000-0000-4000-8000-000000000001',1,'archive')$$,'admin archives a published notice through the separate visibility operation');

reset role;
set local role anon;
select is((select count(*) from public.events where slug='workflow-test-event'),1::bigint,'anonymous visitors see the published row');
select throws_ok($$select public.editor_read_activity_revision('event','80000000-0000-4000-8000-000000000002')$$,'42501', null::text, 'anonymous callers cannot inspect a private revision by ID');
reset role;

select lives_ok($$select public.search_public_notices('archive',1,24)$$,'notice archive query returns a bounded public page');
select ok((public.search_public_notices('archive',1,24)->'items') @> jsonb_build_array(jsonb_build_object('slug','sample-notice')),'explicitly archived published notice remains readable through Archive');
select ok(not ((public.search_public_notices('current',1,24)->'items') @> jsonb_build_array(jsonb_build_object('slug','sample-notice'))),'archived notice is omitted from Current');


-- Additional acceptance cases run in the same rollback-only fixture transaction.
reset role;
select set_config('rdta.seed_mode','on',true);
insert into private.content_entities(id,content_kind,current_public_version)
select ('a8200000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'event',1 from generate_series(1,7) i;
insert into public.events(id,title,slug,summary,body,event_type,date_mode,starts_at,ends_at,venue,event_state,publication_state,is_archived,published_at)
select ('a8200000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'Boundary fixture '||i,'boundary-fixture-'||i,'Synthetic summary','Synthetic text','test','timed',
 case when i in (1,2,3) then statement_timestamp()-interval '1 hour' when i=4 then statement_timestamp()-interval '2 days' when i=5 then statement_timestamp()-interval '4 days' else statement_timestamp()+interval '1 day' end,
 case when i=1 then statement_timestamp()+interval '1 hour' when i=2 then null when i=3 then statement_timestamp() when i=4 then statement_timestamp()-interval '1 day' when i=5 then statement_timestamp()-interval '3 days' else null end,
 'Synthetic venue','scheduled',case when i=7 then 'unpublished' else 'published' end,i=6,case when i=7 then null else now() end from generate_series(1,7) i;
insert into private.content_entities(id,content_kind,current_public_version)
select ('a8300000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'notice',1 from generate_series(1,3) i;
insert into public.notices(id,title,slug,category,summary,body,issued_on,response_deadline_at,visibility_expires_at,publication_state,published_at)
select ('a8300000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'Notice boundary '||i,'notice-boundary-'||i,'test','Approved fixture summary','Escaped text <script> is not markup',(statement_timestamp() at time zone 'Asia/Kolkata')::date,
 statement_timestamp()-interval '1 minute',case when i=1 then statement_timestamp()+interval '1 day' when i=2 then statement_timestamp() else null end,'published',now() from generate_series(1,3) i;
select set_config('rdta.seed_mode','off',true);
set local role anon;
select ok((public.search_public_events('ongoing',1,24)->'items') @> '[{"slug":"boundary-fixture-1"}]'::jsonb,'confirmed future end qualifies as ongoing');
select ok(not ((public.search_public_events('ongoing',1,24)->'items') @> '[{"slug":"boundary-fixture-2"}]'::jsonb),'unknown end does not qualify as ongoing');
select ok((public.search_public_events('started',1,24)->'items') @> '[{"slug":"boundary-fixture-2"}]'::jsonb,'started unknown-end event has an accurate separate group');
select ok(not ((public.search_public_events('upcoming',1,24)->'items') @> '[{"slug":"boundary-fixture-2"}]'::jsonb),'started event is no longer upcoming');
select ok((public.search_public_events('past',1,24)->'items') @> '[{"slug":"boundary-fixture-3"}]'::jsonb,'exact ending boundary belongs in Past');
select is(public.search_public_events('past',1,1)->'items'->0->>'slug','boundary-fixture-3','Past is newest first');
select is(public.search_public_events('past',2,1)->'items'->0->>'slug','boundary-fixture-4','Past pagination preserves ordering without duplicates');
select is(jsonb_array_length(public.search_public_events('past',1,999)->'items'),3,'oversized page request remains bounded to available approved rows');
select is((select count(*) from public.events where slug='boundary-fixture-7'),0::bigint,'unpublished event detail is denied by RLS');
select is((select count(*) from public.events where slug='boundary-fixture-6'),1::bigint,'archived published event detail remains readable');
select ok(not ((public.search_public_events('upcoming',1,24)->'items') @> '[{"slug":"boundary-fixture-6"}]'::jsonb),'archived event is absent from discovery');
select ok((public.search_public_notices('current',1,24)->'items') @> '[{"slug":"notice-boundary-1"}]'::jsonb,'passed response deadline does not hide Current notice');
select ok((public.search_public_notices('archive',1,24)->'items') @> '[{"slug":"notice-boundary-2"}]'::jsonb,'visibility equality moves notice to Archive');
select ok((public.search_public_notices('current',1,24)->'items') @> '[{"slug":"notice-boundary-3"}]'::jsonb,'notice without expiry remains Current');
select is((select count(*) from public.notices where slug='notice-boundary-2'),1::bigint,'expired published notice detail remains readable');
select ok((public.search_public_notices('current',1,24)->'items'->0) ? 'summary','public notice projection includes its approved summary');
select ok((public.search_public_notices('current',1,24)->'items'->0) ? 'official_links','public notice projection retains approved official links');
reset role;
select ok(not private.activity_payload_is_valid('event',jsonb_set(current_setting('test.event_payload')::jsonb,'{registration_enabled}','true'::jsonb),true),'enabled registration without an approved destination is rejected in PostgreSQL');
select ok(not private.activity_payload_is_valid('event',jsonb_set(current_setting('test.event_payload')::jsonb,'{cover_media_id}','"ffffffff-ffff-4fff-8fff-ffffffffffff"'::jsonb),true),'unapproved/nonexistent cover media blocks publication');
select is(private.club_publication_requirements('80000000-0000-4000-8000-000000000001','{}'::jsonb,'Synthetic owner'),false,'missing permission evidence fails closed, never SQL NULL');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a8100000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a8100000-0000-4000-8000-000000000002',true);
select set_config('test.revised_event',public.editor_create_activity_draft('event',(select id from public.events where slug='workflow-test-event'),1,current_setting('test.event_payload')::jsonb)->>'id',true);
select is(public.editor_create_activity_draft('event',(select id from public.events where slug='workflow-test-event'),1,current_setting('test.event_payload')::jsonb)->>'id',current_setting('test.revised_event'),'duplicate draft request reuses the existing open revision');
select throws_ok(format('select public.editor_save_activity_draft(''event'',%L::uuid,null,current_setting(''test.event_payload'')::jsonb)',current_setting('test.revised_event')),'22023',null::text,'save cannot omit its expected version');
select set_config('test.revised_version',public.editor_save_activity_draft('event',current_setting('test.revised_event')::uuid,1,current_setting('test.event_payload')::jsonb)::text,true);
select throws_ok(format('select public.editor_save_activity_draft(''event'',%L::uuid,1,current_setting(''test.event_payload'')::jsonb)',current_setting('test.revised_event')),'40001',null::text,'stale activity save cannot overwrite another version');
select throws_ok(format('select public.editor_submit_activity_revision(''event'',%L::uuid,null)',current_setting('test.revised_event')),'40001',null::text,'NULL cannot bypass activity submission version checks');
select set_config('test.revised_version',public.editor_submit_activity_revision('event',current_setting('test.revised_event')::uuid,current_setting('test.revised_version')::integer)::text,true);
select set_config('request.jwt.claims','{"sub":"a8100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a8100000-0000-4000-8000-000000000001',true);
select lives_ok(format('select public.admin_record_activity_verification(''event'',%L::uuid,%s,''Rollback test approval'',null,''approved'')',current_setting('test.revised_event'),current_setting('test.revised_version')),'new activity approval binds the submitted version');
select lives_ok(format('select public.admin_record_activity_verification(''event'',%L::uuid,%s,''Rollback test denial'',null,''denied'')',current_setting('test.revised_event'),current_setting('test.revised_version')),'later denial is retained as the latest decision');
select throws_ok(format('select public.admin_publish_activity_revision(''event'',%L::uuid,%s,1)',current_setting('test.revised_event'),current_setting('test.revised_version')),'23514',null::text,'latest denied decision overrides prior approval');
select lives_ok(format('select public.admin_record_activity_verification(''event'',%L::uuid,%s,''Rollback test renewed approval'',null,''approved'')',current_setting('test.revised_event'),current_setting('test.revised_version')),'administrator can renew exact-version approval');
select set_config('test.revised_version',public.editor_reopen_activity_revision('event',current_setting('test.revised_event')::uuid,current_setting('test.revised_version')::integer)::text,true);
select set_config('test.revised_version',public.editor_submit_activity_revision('event',current_setting('test.revised_event')::uuid,current_setting('test.revised_version')::integer)::text,true);
select throws_ok(format('select public.admin_publish_activity_revision(''event'',%L::uuid,%s,1)',current_setting('test.revised_event'),current_setting('test.revised_version')),'23514',null::text,'reopening invalidates approval even when the payload is unchanged');
select lives_ok(format('select public.admin_record_activity_verification(''event'',%L::uuid,%s,''Rollback test fresh review after reopening'',null,''approved'')',current_setting('test.revised_event'),current_setting('test.revised_version')),'fresh review restores eligibility for the new revision version');
select throws_ok(format('select public.admin_publish_activity_revision(''event'',%L::uuid,null,null)',current_setting('test.revised_event')),'40001',null::text,'NULL revision/public versions cannot bypass publication conflicts');
select lives_ok(format('select public.admin_publish_activity_revision(''event'',%L::uuid,%s,1)',current_setting('test.revised_event'),current_setting('test.revised_version')),'freshly approved revision replaces public snapshot transactionally');
select lives_ok($$select public.admin_set_activity_visibility('event',(select id from public.events where slug='workflow-test-event'),2,'archive')$$,'administrator can archive a published event');
select is((select is_archived from public.events where slug='workflow-test-event'),true,'archive keeps the readable approved snapshot');
select throws_ok($$select public.admin_set_activity_visibility('event',(select id from public.events where slug='workflow-test-event'),null,'unpublish')$$,'40001',null::text,'NULL cannot bypass visibility version checks');
select lives_ok($$select public.admin_set_activity_visibility('event',(select id from public.events where slug='workflow-test-event'),3,'unpublish')$$,'administrator can unpublish an archived event');
select is((select count(*) from public.events where slug='workflow-test-event'),0::bigint,'unpublish removes public event access');
reset role;
select * from finish();
rollback;
