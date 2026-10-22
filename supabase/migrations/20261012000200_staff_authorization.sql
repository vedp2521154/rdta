-- Invitation-only staff access contracts. No account can provision itself.
begin;

do $role$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'rdta_staff_rpc_owner') then
    create role rdta_staff_rpc_owner nologin noinherit;
  end if;
end
$role$;

-- PostgreSQL 17 gives a CREATEROLE creator ADMIN but not SET/INHERIT by
-- default. The trusted migration owner must be able to transfer ownership
-- and maintain these functions. No application/API role receives membership.
grant rdta_staff_rpc_owner to postgres with inherit true, set true;

grant usage on schema public, private, auth to rdta_staff_rpc_owner;
grant create on schema public to rdta_staff_rpc_owner;
grant select on private.staff_accounts to rdta_staff_rpc_owner;
grant update on private.staff_accounts to rdta_staff_rpc_owner;
grant insert on private.audit_events to rdta_staff_rpc_owner;
grant execute on function auth.uid() to rdta_staff_rpc_owner;
grant execute on function auth.jwt() to rdta_staff_rpc_owner;

create function public.get_my_staff_access()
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
declare caller_id uuid := auth.uid();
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

create function public.admin_list_staff_access()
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
declare caller_id uuid := auth.uid();
begin
  if caller_id is null or coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2'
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

create function public.admin_change_staff_access(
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
  caller_id uuid := auth.uid();
  current_record private.staff_accounts%rowtype;
begin
  if caller_id is null or coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2'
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

alter function public.get_my_staff_access() owner to rdta_staff_rpc_owner;
alter function public.admin_list_staff_access() owner to rdta_staff_rpc_owner;
alter function public.admin_change_staff_access(uuid, text, boolean) owner to rdta_staff_rpc_owner;

revoke create on schema public from rdta_staff_rpc_owner;
revoke all on function public.get_my_staff_access() from public, anon, authenticated, service_role;
revoke all on function public.admin_list_staff_access() from public, anon, authenticated, service_role;
revoke all on function public.admin_change_staff_access(uuid, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.get_my_staff_access() to authenticated;
grant execute on function public.admin_list_staff_access() to authenticated;
grant execute on function public.admin_change_staff_access(uuid, text, boolean) to authenticated;

commit;
