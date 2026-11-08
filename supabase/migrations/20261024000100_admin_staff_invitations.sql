-- Application-assisted invitations, with staff membership recorded only by
-- the existing AAL2-protected staff-management RPC boundary.
begin;

grant insert on private.staff_accounts to rdta_staff_rpc_owner;
grant create on schema public to rdta_staff_rpc_owner;

create function public.admin_provision_staff(
  p_user_id uuid,
  p_display_name text,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  caller_id uuid := private.request_actor_id();
begin
  if caller_id is null
    or private.request_assurance_level() <> 'aal2'
    or not exists (
      select 1 from private.staff_accounts as caller
      where caller.auth_user_id = caller_id
        and caller.role = 'admin'
        and caller.is_active
    ) then
    raise exception using errcode = '42501', message = 'active AAL2 administrator required';
  end if;

  if p_user_id is null
    or p_display_name is null
    or length(pg_catalog.btrim(p_display_name)) not between 2 and 120
    or p_role is null
    or p_role not in ('editor', 'admin') then
    raise exception using errcode = '22023', message = 'invalid staff provisioning input';
  end if;

  if p_user_id = caller_id then
    raise exception using errcode = '42501', message = 'administrator cannot provision self';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(7403202601);

  insert into private.staff_accounts (auth_user_id, display_name, role, is_active, revoked_at)
  values (p_user_id, pg_catalog.btrim(p_display_name), p_role, true, null);

  insert into private.audit_events (actor_id, action, changed_fields)
  values (
    caller_id,
    'staff_change',
    pg_catalog.jsonb_build_object(
      'provisioning_method', 'application_invitation',
      'target_user_id', p_user_id,
      'new_display_name', pg_catalog.btrim(p_display_name),
      'new_role', p_role,
      'new_is_active', true
    )
  );
end
$function$;

alter function public.admin_provision_staff(uuid, text, text) owner to rdta_staff_rpc_owner;
revoke create on schema public from rdta_staff_rpc_owner;
revoke all on function public.admin_provision_staff(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_provision_staff(uuid, text, text) to authenticated;

commit;
