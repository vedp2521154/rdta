-- Optional JSON fields encoded as JSON null must become SQL NULL before they
-- reach the public snapshot's constraints. In particular, the public clubs
-- table permits an omitted schedule but requires any present schedule to be
-- an object.
create or replace function public.admin_publish_club_revision(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); revision private.content_revisions%rowtype; entity private.content_entities%rowtype; revision_entity_id uuid; new_version integer; old_slug text;
begin
  if p_expected_version is null or p_expected_version<1 or p_expected_public_version is null or p_expected_public_version<0 then raise exception using errcode='22023',message='expected revision and public versions are required'; end if;
  select entity_id into revision_entity_id from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(revision_entity_id);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if not found or revision.revision_state<>'submitted' then raise exception using errcode='55000',message='only a submitted revision can be published'; end if;
  select * into entity from private.content_entities where id=revision.entity_id and content_kind='club' for update;
  if revision.revision_version<>p_expected_version or revision.base_public_version<>p_expected_public_version or entity.current_public_version<>p_expected_public_version then
    raise exception using errcode='40001',message='public content changed; reload this revision before publishing'; end if;
  if not private.club_payload_is_valid(revision.payload,true) or nullif(btrim(entity.fact_owner),'') is null then raise exception using errcode='23514',message='required club facts or fact owner are missing'; end if;
  if not exists(select 1 from private.content_evidence v where v.revision_id=revision.id and v.evidence_kind='verification' and v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(revision.payload)) then
    raise exception using errcode='23514',message='administrator verification for this exact revision is required'; end if;
  select slug into old_slug from public.clubs where id=entity.id for update;
  new_version := entity.current_public_version+1;
  insert into public.clubs(id,name,slug,locality_id,address,phone_e164,whatsapp_e164,email_public,directions_url,description,joining_instructions,schedule,eligibility_text,coach_summary,cover_media_id,club_state,last_verified_on,publication_state,is_archived,public_version,published_at)
  values(entity.id,revision.payload->>'name',revision.payload->>'slug',(revision.payload->>'locality_id')::uuid,revision.payload->>'address',revision.payload->>'phone_e164',revision.payload->>'whatsapp_e164',revision.payload->>'email_public',revision.payload->>'directions_url',revision.payload->>'description',revision.payload->>'joining_instructions',nullif(revision.payload->'schedule','null'::jsonb),revision.payload->>'eligibility_text',revision.payload->>'coach_summary',nullif(revision.payload->>'cover_media_id','')::uuid,revision.payload->>'club_state',(revision.payload->>'last_verified_on')::date,'published',coalesce((select c.is_archived from public.clubs c where c.id=entity.id),false),new_version,pg_catalog.now())
  on conflict(id) do update set name=excluded.name,slug=excluded.slug,locality_id=excluded.locality_id,address=excluded.address,phone_e164=excluded.phone_e164,whatsapp_e164=excluded.whatsapp_e164,email_public=excluded.email_public,directions_url=excluded.directions_url,description=excluded.description,joining_instructions=excluded.joining_instructions,schedule=excluded.schedule,eligibility_text=excluded.eligibility_text,coach_summary=excluded.coach_summary,cover_media_id=excluded.cover_media_id,club_state=excluded.club_state,last_verified_on=excluded.last_verified_on,publication_state='published',is_archived=excluded.is_archived,public_version=excluded.public_version,published_at=excluded.published_at;
  update private.content_entities set current_public_version=new_version,verification_state='verified' where id=entity.id;
  update private.content_revisions set revision_state='published',decision_actor_id=caller,decided_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=revision.id;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,entity.id,revision.id,'publish','["club public snapshot"]'::jsonb);
  return jsonb_build_object('entity_id',entity.id,'slug',revision.payload->>'slug','old_slug',old_slug,'public_version',new_version);
end; $$;
