-- Read-only database-role simulation; not a provider login/MFA acceptance test.
-- No users, staff rows, fixtures, content or grants are created or changed.
begin read only;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);

do $audit$
begin
  if exists (select 1 from public.get_my_staff_access()) then
    raise exception 'verification identity must not have a staff account';
  end if;
  begin
    perform public.admin_list_staff_access();
    raise exception 'non-staff caller unexpectedly read staff';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.editor_list_club_revisions();
    raise exception 'non-staff caller unexpectedly read revisions';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_read_site_settings();
    raise exception 'non-staff caller unexpectedly read private settings';
  exception when insufficient_privilege then null;
  end;
end;
$audit$;
rollback;
