-- Let administrators clear an unverified private fact owner on an unpublished draft.
-- A blank field is intentionally valid while saving a draft; publication still
-- requires an accountable fact owner and a current verification date.
create or replace function public.editor_save_club_draft(p_revision_id uuid,p_expected_version integer,p_payload jsonb,p_fact_owner text)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); is_admin boolean; revision private.content_revisions%rowtype; revision_entity_id uuid;
begin
  select s.role='admin' into is_admin from private.staff_accounts s where s.auth_user_id=caller and s.is_active;
  if p_expected_version is null or p_expected_version<1 or (p_fact_owner is not null and length(btrim(p_fact_owner))>160)
    or (not is_admin and nullif(btrim(p_fact_owner),'') is not null) or not private.club_payload_is_valid(p_payload,false) then
    raise exception using errcode='22023',message='invalid club draft payload'; end if;
  select entity_id into revision_entity_id from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(revision_entity_id);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if revision.revision_state<>'draft' then raise exception using errcode='55000',message='only a draft can be saved; reopen a rejected revision first'; end if;
  if revision.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload the current content'; end if;
  update private.content_revisions set payload=p_payload,revision_state='draft',rejection_reason=null,submitted_at=null,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=p_revision_id returning revision_version into p_expected_version;
  update private.content_entities
    set fact_owner=case when is_admin then nullif(btrim(p_fact_owner),'') else fact_owner end,
        verification_state='pending'
    where id=revision.entity_id;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'save','["club draft"]'::jsonb);
  return p_expected_version;
end; $$;
