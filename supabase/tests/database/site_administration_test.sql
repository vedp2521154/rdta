begin;
select no_plan();

select has_function('public','editor_list_admin_clubs',array['text','integer','integer'],'protected paginated club administration RPC exists');
select has_function('public','admin_list_localities',array['text','integer','integer'],'admin locality list RPC exists');
select has_function('public','admin_save_locality',array['uuid','timestamp with time zone','text','boolean'],'admin locality change RPC exists');
select has_function('public','admin_read_site_settings',array[]::text[],'admin settings read RPC exists');
select has_function('public','admin_create_site_settings_draft',array[]::text[],'admin settings draft RPC exists');
select has_function('public','admin_publish_site_settings_revision',array['uuid','integer','integer'],'admin settings publish RPC exists');
select has_function('public','admin_record_club_review',array['uuid','integer','text','text','text','text','text','text'],'revision-bound club evidence RPC exists');
select ok(not has_function_privilege('anon','public.admin_save_locality(uuid,timestamp with time zone,text,boolean)','EXECUTE'),'anonymous callers cannot change localities');
select ok(not has_table_privilege('authenticated','private.content_evidence','SELECT'),'staff cannot read private evidence tables directly');
select ok(not has_table_privilege('authenticated','public.site_content','UPDATE'),'staff cannot directly update approved settings snapshots');

insert into auth.users(id,email,aud,role,email_confirmed_at) values
 ('a7100000-0000-4000-8000-000000000001','site-admin@example.invalid','authenticated','authenticated',now()),
 ('a7100000-0000-4000-8000-000000000002','site-editor@example.invalid','authenticated','authenticated',now());
insert into private.staff_accounts(auth_user_id,display_name,role,is_active,revoked_at) values
 ('a7100000-0000-4000-8000-000000000001','Site Admin','admin',true,null),
 ('a7100000-0000-4000-8000-000000000002','Site Editor','editor',true,null);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7100000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000002',true);
select throws_ok($$select public.admin_list_localities('',1,30)$$,'42501', null::text, 'editor is denied locality reads through the RPC');
select throws_ok($$select public.admin_save_locality(null,null,'Unauthorized locality',true)$$,'42501', null::text, 'editor is denied locality writes through the RPC');
select throws_ok($$select public.admin_read_site_settings()$$,'42501', null::text, 'editor is denied site settings reads through the RPC');
select throws_ok($$select public.admin_create_site_settings_draft()$$,'42501', null::text, 'editor is denied settings draft creation through the RPC');
select is((public.editor_read_club_revision('80000000-0000-4000-8000-000000000001')->>'fact_owner_recorded')::boolean,true,'editor receives only whether an owner record exists');
select ok(not (public.editor_read_club_revision('80000000-0000-4000-8000-000000000001') ? 'fact_owner'),'editor response excludes the private fact-owner identity');

select set_config('request.jwt.claims','{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000001',true);
select ok((public.admin_dashboard_summary()->>'submitted_revisions')::integer >= 0,'protected dashboard returns a real revision count');
select ok((public.editor_list_admin_clubs('',1,20)->'items') is not null,'admin sees all paginated club management records');
select lives_ok($$select public.admin_save_locality(null,null,'M7 Synthetic locality',true)$$,'administrator can create a normalized locality');
select throws_ok($$select public.admin_save_locality('10000000-0000-4000-8000-000000000001',(select updated_at from public.localities where id='10000000-0000-4000-8000-000000000001'),'Renamed sample locality',false)$$,'23514', null::text, 'referenced locality cannot be disabled');

select set_config('test.settings_draft',public.admin_create_site_settings_draft()->>'id',true);
select set_config('test.settings_version','1',true);
select throws_ok(format('select public.admin_submit_site_settings_draft(%L::uuid,null,null)',current_setting('test.settings_draft')),'40001',null::text,'NULL settings versions cannot bypass optimistic checks');
select throws_ok(format('select public.admin_submit_site_settings_draft(%L::uuid,1,1)',current_setting('test.settings_draft')),'23514', null::text, 'incomplete settings cannot be submitted');
select set_config('test.settings_version',public.admin_save_site_settings_draft(current_setting('test.settings_draft')::uuid,1,1,
  '{"association_name":"Synthetic settings only","privacy_version":"test-v1","public_contact":"site-contact@example.invalid","social_links":{},"brand_references":{}}'::jsonb)::text,true);
select set_config('test.settings_version',public.admin_submit_site_settings_draft(current_setting('test.settings_draft')::uuid,current_setting('test.settings_version')::integer,1)::text,true);
select is((select count(*) from public.site_content where id='70000000-0000-4000-8000-000000000001'),0::bigint,'unpublished submitted settings remain inaccessible through RLS');
select lives_ok(format('select public.admin_publish_site_settings_revision(%L::uuid,%s,1)',current_setting('test.settings_draft'),current_setting('test.settings_version')),'administrator publishes settings through the controlled revision operation');
select is((select content->>'association_name' from public.site_content where id='70000000-0000-4000-8000-000000000001'),'Synthetic settings only'::text,'publication atomically replaces the approved singleton settings');
reset role;
select is((select count(*) from private.audit_events where revision_id=current_setting('test.settings_draft')::uuid and action='settings_publish'),1::bigint,'settings publication records its decision actor and audit event');
set local role authenticated;

reset role;
select * from finish();
rollback;
