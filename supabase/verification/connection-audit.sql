-- Operator-only, read-only audit. Run in the intended project's SQL editor.
-- Contains no seeds, writes, private content, Auth tokens, or credential output.
begin read only;

select version, name
from supabase_migrations.schema_migrations
order by version;

select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity as rls_enabled,
  pg_catalog.has_table_privilege('anon', c.oid, 'SELECT') as anon_select,
  pg_catalog.has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') as anon_mutation,
  pg_catalog.has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE') as authenticated_mutation
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and (
  (n.nspname = 'public' and c.relname in ('localities','clubs','events','notices','achievements','media_assets','site_content'))
  or n.nspname = 'private'
)
order by n.nspname, c.relname;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname in ('public', 'private')
order by schemaname, tablename, policyname;

select pg_catalog.has_schema_privilege('anon', 'private', 'USAGE') as anon_private_usage,
  pg_catalog.has_schema_privilege('authenticated', 'private', 'USAGE') as authenticated_private_usage;

select p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer, p.provolatile as volatility,
  pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
  pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and (
  p.proname like 'search_public_%' or p.proname like 'editor_%'
  or p.proname like 'admin_%' or p.proname in ('get_my_staff_access', 'public_activity_now')
)
order by p.proname, arguments;

commit;
