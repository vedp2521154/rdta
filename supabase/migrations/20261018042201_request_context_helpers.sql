-- Hosted Auth schema is provider-owned: project-owner GRANTs of auth schema
-- usage to custom NOLOGIN owners can be ignored with a warning. Keep the
-- existing role/MFA checks and delegate only current-request identity/AAL to
-- two non-exposed, read-only helpers owned by the trusted migration operator.
-- No table, snapshot, staff membership or public privilege is changed.
begin;

create function private.request_actor_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select auth.uid() $$;

create function private.request_assurance_level() returns text
language sql stable security definer set search_path = ''
as $$ select coalesce(auth.jwt() ->> 'aal', 'aal1') $$;

revoke all on function private.request_actor_id(), private.request_assurance_level()
  from public, anon, authenticated, service_role;
grant execute on function private.request_actor_id(), private.request_assurance_level()
  to rdta_staff_rpc_owner, rdta_editorial_rpc_owner;

create or replace function public.get_my_staff_access()
returns table (
  user_id uuid,
  display_name text,
  role text,
  is_active boolean,
  provisioned_at timestamptz,
  revoked_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare caller_id uuid := private.request_actor_id();
begin
  if caller_id is null then
    raise exception using errcode = '42501', message = 'verified sign-in required';
  end if;

  return query
    select staff.auth_user_id, staff.display_name, staff.role, staff.is_active,
      staff.provisioned_at, staff.revoked_at
    from private.staff_accounts as staff
    where staff.auth_user_id = caller_id;
end
$function$;

create or replace function public.admin_list_staff_access()
returns table (
  user_id uuid,
  display_name text,
  role text,
  is_active boolean,
  provisioned_at timestamptz,
  revoked_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare caller_id uuid := private.request_actor_id();
begin
  if caller_id is null or private.request_assurance_level() <> 'aal2'
    or not exists (
      select 1 from private.staff_accounts as caller
      where caller.auth_user_id = caller_id
        and caller.role = 'admin'
        and caller.is_active
    ) then
    raise exception using errcode = '42501', message = 'active AAL2 administrator required';
  end if;

  return query
    select staff.auth_user_id, staff.display_name, staff.role, staff.is_active,
      staff.provisioned_at, staff.revoked_at
    from private.staff_accounts as staff
    order by staff.created_at, staff.auth_user_id;
end
$function$;

create or replace function public.admin_change_staff_access(
  p_user_id uuid,
  p_role text,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  caller_id uuid := private.request_actor_id();
  current_record private.staff_accounts%rowtype;
begin
  if caller_id is null or private.request_assurance_level() <> 'aal2'
    or not exists (
      select 1 from private.staff_accounts as caller
      where caller.auth_user_id = caller_id
        and caller.role = 'admin'
        and caller.is_active
    ) then
    raise exception using errcode = '42501', message = 'active AAL2 administrator required';
  end if;

  if p_user_id is null or p_role is null or p_role not in ('admin', 'editor') or p_is_active is null then
    raise exception using errcode = '22023', message = 'invalid staff access change';
  end if;

  if p_user_id = caller_id then
    raise exception using errcode = '42501', message = 'administrators cannot change their own access';
  end if;

  -- Serialize all access changes before evaluating whether an admin remains.
  perform pg_catalog.pg_advisory_xact_lock(7403202601);

  select staff.* into current_record
  from private.staff_accounts as staff
  where staff.auth_user_id = p_user_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'staff account is not provisioned';
  end if;

  if current_record.is_active and current_record.role = 'admin'
    and (not p_is_active or p_role <> 'admin')
    and not exists (
      select 1 from private.staff_accounts as replacement
      where replacement.auth_user_id <> p_user_id
        and replacement.is_active
        and replacement.role = 'admin'
    ) then
    raise exception using errcode = '23514', message = 'the last active administrator cannot be disabled or demoted';
  end if;

  update private.staff_accounts as staff
  set role = p_role,
      is_active = p_is_active,
      revoked_at = case when p_is_active then null else pg_catalog.now() end
  where staff.auth_user_id = p_user_id;

  insert into private.audit_events (actor_id, action, changed_fields)
  values (
    caller_id,
    'staff_change',
    pg_catalog.jsonb_build_object(
      'target_user_id', p_user_id,
      'old_role', current_record.role,
      'new_role', p_role,
      'old_is_active', current_record.is_active,
      'new_is_active', p_is_active
    )
  );
end
$function$;

create or replace function private.require_editor() returns uuid language plpgsql stable security invoker set search_path = '' as $$
declare caller uuid := private.request_actor_id();
begin
  if caller is null or private.request_assurance_level() <> 'aal2'
    or not exists (select 1 from private.staff_accounts s where s.auth_user_id = caller and s.is_active and s.role in ('editor','admin'))
  then raise exception using errcode='42501', message='active AAL2 editor required'; end if;
  return caller;
end; $$;

create or replace function private.require_admin() returns uuid language plpgsql stable security invoker set search_path = '' as $$
declare caller uuid := private.request_actor_id();
begin
  if caller is null or private.request_assurance_level() <> 'aal2'
    or not exists (select 1 from private.staff_accounts s where s.auth_user_id = caller and s.is_active and s.role = 'admin')
  then raise exception using errcode='42501', message='active AAL2 administrator required'; end if;
  return caller;
end; $$;

commit;
