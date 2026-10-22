-- Read-only post-test catalog/state audit. Returns counts and grants, no identities.
select jsonb_build_object(
 'authUserCount',(select count(*) from auth.users),
 'staffCount',(select count(*) from private.staff_accounts),
 'publicSnapshotCounts',(select jsonb_build_object('clubs',(select count(*) from public.clubs),'events',(select count(*) from public.events),'notices',(select count(*) from public.notices),'siteSettings',(select count(*) from public.site_content))),
 'privateRevisionCount',(select count(*) from private.content_revisions),
 'auditEventCount',(select count(*) from private.audit_events),
 'migrationVersions',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations),
 'publicRlsEnabled',(select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('clubs','events','notices','site_content','localities','achievements','media_assets')),
 'anonymousPrivateSchemaDenied',not has_schema_privilege('anon','private','usage'),
 'authenticatedPrivateSchemaDenied',not has_schema_privilege('authenticated','private','usage'),
 'authenticatedDirectSnapshotWritesDenied',(select bool_and(not has_table_privilege('authenticated',format('public.%I',name),'insert,update,delete')) from unnest(array['clubs','events','notices','site_content']) name),
 'pgtapInstalled',(select exists(select 1 from pg_extension where extname='pgtap')),
 'noticeSummaryPresent',(select exists(select 1 from information_schema.columns where table_schema='public' and table_name='notices' and column_name='summary')),
 'reviewVersionBindingPresent',(select exists(select 1 from information_schema.columns where table_schema='private' and table_name='content_evidence' and column_name='approved_revision_version'))
) as verification;
