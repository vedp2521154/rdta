-- Bind every new decision to an exact revision version; retain old evidence.
-- Legacy evidence remains private history and requires fresh review for publication.
begin;
alter table private.content_evidence add column approved_revision_version integer check(approved_revision_version>0);
alter table private.content_evidence add column review_sequence bigint generated always as identity;
grant usage on sequence private.content_evidence_review_sequence_seq to rdta_editorial_rpc_owner;
create function private.bind_evidence_revision_version() returns trigger language plpgsql security invoker set search_path='' as $$
declare r private.content_revisions%rowtype;
begin
  if new.revision_id is not null and new.evidence_scope in ('verification','contact_permission','location_permission','activity_verification') then
    select * into r from private.content_revisions where id=new.revision_id;
    new.approved_revision_version:=case when r.revision_state='submitted' then r.revision_version else null end;
  else new.approved_revision_version:=null; end if;
  return new;
end; $$;
revoke all on function private.bind_evidence_revision_version() from public,anon,authenticated,service_role;
grant execute on function private.bind_evidence_revision_version() to rdta_editorial_rpc_owner;
create trigger bind_evidence_revision_version before insert on private.content_evidence for each row execute function private.bind_evidence_revision_version();


create or replace function private.club_publication_requirements(p_revision_id uuid,p_payload jsonb,p_fact_owner text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select coalesce((nullif(btrim(p_fact_owner),'') is not null
    and (select v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(p_payload) and v.approved_revision_version=(select r.revision_version from private.content_revisions r where r.id=p_revision_id)
      from private.content_evidence v where v.revision_id=p_revision_id and v.evidence_scope='verification' order by v.review_sequence desc limit 1)
    and (select v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(p_payload) and v.approved_revision_version=(select r.revision_version from private.content_revisions r where r.id=p_revision_id)
      from private.content_evidence v where v.revision_id=p_revision_id and v.evidence_scope='contact_permission' order by v.review_sequence desc limit 1)
    and (select v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(p_payload) and v.approved_revision_version=(select r.revision_version from private.content_revisions r where r.id=p_revision_id)
      from private.content_evidence v where v.revision_id=p_revision_id and v.evidence_scope='location_permission' order by v.review_sequence desc limit 1)
),false)
$$;

create or replace function public.editor_read_club_revision(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); result jsonb;
begin
  select jsonb_build_object('id',r.id,'entity_id',r.entity_id,'payload',r.payload,'locality',(select l.label from public.localities l where l.id=case when r.payload->>'locality_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then (r.payload->>'locality_id')::uuid else null end),
    'revision_number',r.revision_number,'revision_version',r.revision_version,'state',r.revision_state,'base_public_version',r.base_public_version,'current_public_version',e.current_public_version,
    'created_at',r.created_at,'updated_at',r.updated_at,'submitted_at',r.submitted_at,'rejection_reason',r.rejection_reason,
    'approval_state',coalesce((select v.permission_status='approved' and coalesce(v.permission_status='approved' and v.approved_payload_hash=private.club_payload_hash(r.payload) and v.approved_revision_version=r.revision_version,false)
      from private.content_evidence v where v.revision_id=r.id and v.evidence_scope='verification' order by v.review_sequence desc limit 1),false),
    'fact_owner_recorded',nullif(btrim(e.fact_owner),'') is not null)
  into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id where r.id=p_revision_id and r.content_kind='club';
  if result is null then raise exception using errcode='P0002',message='revision not found'; end if;
  return result;
end; $$;

create or replace function public.admin_read_club_review(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); result jsonb;
begin
  select jsonb_build_object('revision_id',r.id,'entity_id',r.entity_id,'revision_version',r.revision_version,'state',r.revision_state,
    'fact_owner',e.fact_owner,'evidence',coalesce((select jsonb_agg(jsonb_build_object('kind',v.evidence_kind,'scope',v.evidence_scope,'summary',v.source_summary,'reference',v.evidence_reference,'status',v.permission_status,'notes',v.review_notes,'approved_at',v.approved_at,'matches_current_revision',coalesce(v.permission_status='approved' and v.approved_payload_hash=private.club_payload_hash(r.payload) and v.approved_revision_version=r.revision_version,false)) order by v.review_sequence desc)
      from private.content_evidence v where v.revision_id=r.id), '[]'::jsonb))
  into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id where r.id=p_revision_id and r.content_kind='club';
  if result is null then raise exception using errcode='P0002',message='revision not found'; end if;
  return result;
end; $$;

create or replace function public.admin_read_activity_review(p_kind text,p_revision_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); result jsonb;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 select jsonb_build_object('revision_id',r.id,'entity_id',r.entity_id,'revision_version',r.revision_version,'state',r.revision_state,
   'evidence',coalesce((select jsonb_agg(jsonb_build_object('kind',v.evidence_kind,'scope',v.evidence_scope,'summary',v.source_summary,'reference',v.evidence_reference,'status',v.permission_status,'approved_at',v.approved_at,'matches_current_revision',coalesce(v.permission_status='approved' and v.approved_payload_hash=private.club_payload_hash(r.payload) and v.approved_revision_version=r.revision_version,false)) order by v.review_sequence desc) from private.content_evidence v where v.revision_id=r.id),'[]'::jsonb))
 into result from private.content_revisions r where r.id=p_revision_id and r.content_kind=p_kind;
 if result is null then raise exception using errcode='P0002',message='revision not found'; end if; return result;
end; $$;

create function private.lock_activity_revision(p_kind text,p_revision_id uuid) returns void language plpgsql security invoker set search_path='' as $$
declare entity_uuid uuid;
begin
 select entity_id into entity_uuid from private.content_revisions where id=p_revision_id and content_kind=p_kind;
 if not found then raise exception using errcode='P0002',message='revision not found'; end if;
 perform private.lock_club_entity(entity_uuid);
end; $$;
revoke all on function private.lock_activity_revision(text,uuid) from public,anon,authenticated,service_role;
grant execute on function private.lock_activity_revision(text,uuid) to rdta_editorial_rpc_owner;

create or replace function public.admin_publish_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); rev private.content_revisions%rowtype; ent private.content_entities%rowtype; p jsonb; next_version integer; published_slug text;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 perform private.lock_activity_revision(p_kind,p_revision_id);
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted revisions can be published'; end if;
 perform private.lock_club_entity(rev.entity_id);
 select * into ent from private.content_entities where id=rev.entity_id and content_kind=p_kind for update;
 if not found or rev.revision_version is distinct from p_expected_version or rev.base_public_version is distinct from p_expected_public_version or ent.current_public_version is distinct from p_expected_public_version then raise exception using errcode='40001',message='public content changed; reload before publication'; end if;
 p:=rev.payload;
 if not private.activity_payload_is_valid(p_kind,p,true) then raise exception using errcode='23514',message='revision is missing required approved fields'; end if;
 if not coalesce((select v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(rev.payload) and v.approved_revision_version=rev.revision_version from private.content_evidence v where v.revision_id=rev.id and v.evidence_kind='verification' and v.evidence_scope='activity_verification' order by v.review_sequence desc limit 1),false) then
  raise exception using errcode='23514',message='administrator verification of this exact submitted revision is required'; end if;
 next_version:=ent.current_public_version+1; published_slug:=p->>'slug';
 if p_kind='event' then
   insert into public.events(id,title,slug,summary,body,event_type,date_mode,starts_at,ends_at,start_on,end_on,timezone,venue,address,directions_url,eligibility_text,public_contact,event_state,status_note,registration_enabled,registration_url,registration_instructions,registration_deadline_at,cover_media_id,publication_state,is_archived,public_version,published_at)
   values(ent.id,p->>'title',p->>'slug',p->>'summary',p->>'body',p->>'event_type',p->>'date_mode',nullif(p->>'starts_at','')::timestamptz,nullif(p->>'ends_at','')::timestamptz,nullif(p->>'start_on','')::date,nullif(p->>'end_on','')::date,coalesce(p->>'timezone','Asia/Kolkata'),p->>'venue',nullif(p->>'address',''),nullif(p->>'directions_url',''),nullif(p->>'eligibility_text',''),nullif(p->>'public_contact',''),p->>'event_state',nullif(p->>'status_note',''),coalesce((p->>'registration_enabled')::boolean,false),nullif(p->>'registration_url',''),nullif(p->>'registration_instructions',''),nullif(p->>'registration_deadline_at','')::timestamptz,nullif(p->>'cover_media_id','')::uuid,'published',false,next_version,pg_catalog.now())
   on conflict(id) do update set title=excluded.title,slug=excluded.slug,summary=excluded.summary,body=excluded.body,event_type=excluded.event_type,date_mode=excluded.date_mode,starts_at=excluded.starts_at,ends_at=excluded.ends_at,start_on=excluded.start_on,end_on=excluded.end_on,timezone=excluded.timezone,venue=excluded.venue,address=excluded.address,directions_url=excluded.directions_url,eligibility_text=excluded.eligibility_text,public_contact=excluded.public_contact,event_state=excluded.event_state,status_note=excluded.status_note,registration_enabled=excluded.registration_enabled,registration_url=excluded.registration_url,registration_instructions=excluded.registration_instructions,registration_deadline_at=excluded.registration_deadline_at,cover_media_id=excluded.cover_media_id,publication_state='published',is_archived=false,public_version=excluded.public_version,published_at=excluded.published_at;
 else
   insert into public.notices(id,title,slug,category,summary,body,issued_on,response_deadline_at,visibility_expires_at,official_links,publication_state,is_archived,public_version,published_at)
   values(ent.id,p->>'title',p->>'slug',p->>'category',p->>'summary',p->>'body',(p->>'issued_on')::date,nullif(p->>'response_deadline_at','')::timestamptz,nullif(p->>'visibility_expires_at','')::timestamptz,coalesce(p->'official_links','[]'::jsonb),'published',false,next_version,pg_catalog.now())
   on conflict(id) do update set title=excluded.title,slug=excluded.slug,category=excluded.category,summary=excluded.summary,body=excluded.body,issued_on=excluded.issued_on,response_deadline_at=excluded.response_deadline_at,visibility_expires_at=excluded.visibility_expires_at,official_links=excluded.official_links,publication_state='published',is_archived=false,public_version=excluded.public_version,published_at=excluded.published_at;
 end if;
 update private.content_entities set current_public_version=next_version,verification_state='verified' where id=ent.id;
 update private.content_revisions set revision_state='published',decision_actor_id=caller,decided_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id;
 insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,approved_by,approved_at) values(ent.id,rev.id,'approval','activity_verification','Administrator publication decision','approved',caller,pg_catalog.now());
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,ent.id,rev.id,p_kind||'_publish',jsonb_build_array(p_kind||' snapshot'));
 return jsonb_build_object('entity_id',ent.id,'slug',published_slug,'public_version',next_version);
end; $$;

create or replace function public.editor_save_activity_draft(p_kind text,p_revision_id uuid,p_expected_version integer,p_payload jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); rev private.content_revisions%rowtype;
begin
 if p_kind not in ('event','notice') or p_expected_version is null or not private.activity_payload_is_valid(p_kind,p_payload,false) then raise exception using errcode='22023',message='invalid activity revision'; end if;
 perform private.lock_activity_revision(p_kind,p_revision_id);
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found then raise exception using errcode='P0002',message='revision not found'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_state<>'draft' then raise exception using errcode='55000',message='only drafts can be saved'; end if;
 if rev.revision_version is distinct from p_expected_version then raise exception using errcode='40001',message='revision changed; reload it before saving'; end if;
 update private.content_revisions set payload=p_payload,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=p_revision_id returning revision_version into p_expected_version;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,p_revision_id,'save',jsonb_build_array(p_kind||' draft'));
 return p_expected_version;
end; $$;

create or replace function public.editor_submit_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); rev private.content_revisions%rowtype; desired_slug text;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 perform private.lock_activity_revision(p_kind,p_revision_id);
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'draft' then raise exception using errcode='55000',message='only an open draft can be submitted'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version is distinct from p_expected_version then raise exception using errcode='40001',message='revision changed; reload it before submission'; end if;
 if not private.activity_payload_is_valid(p_kind,rev.payload,true) then raise exception using errcode='23514',message='required fields or event date rules are incomplete'; end if;
 desired_slug:=rev.payload->>'slug';
 if (p_kind='event' and exists(select 1 from public.events where lower(slug)=lower(desired_slug) and id<>rev.entity_id)) or
    (p_kind='notice' and exists(select 1 from public.notices where lower(slug)=lower(desired_slug) and id<>rev.entity_id)) or
    exists(select 1 from private.content_revisions r where r.entity_id<>rev.entity_id and r.content_kind=p_kind and r.revision_state in ('draft','submitted') and lower(r.payload->>'slug')=lower(desired_slug))
 then raise exception using errcode='23505',message='slug is already used by another public record or open revision'; end if;
 update private.content_revisions set revision_state='submitted',submitted_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'submit',jsonb_build_array(p_kind||' revision'));
 return p_expected_version;
end; $$;

create or replace function public.editor_reopen_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); rev private.content_revisions%rowtype;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 perform private.lock_activity_revision(p_kind,p_revision_id);
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state not in ('submitted','rejected') then raise exception using errcode='55000',message='only submitted or rejected revisions can be reopened'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version is distinct from p_expected_version then raise exception using errcode='40001',message='revision changed; reload it first'; end if;
 update private.content_revisions set revision_state='draft',submitted_at=null,decision_actor_id=null,decided_at=null,rejection_reason=null,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'reopen',jsonb_build_array(p_kind||' revision'));
 return p_expected_version;
end; $$;

create or replace function public.admin_record_activity_verification(p_kind text,p_revision_id uuid,p_expected_version integer,p_source_summary text,p_reference text,p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); rev private.content_revisions%rowtype;
begin
 if p_kind not in ('event','notice') or nullif(btrim(p_source_summary),'') is null or length(p_source_summary)>1000 or (p_reference is not null and length(p_reference)>1000) or p_status not in ('pending','approved','denied') then
  raise exception using errcode='22023',message='verification source or status is invalid'; end if;
 perform private.lock_activity_revision(p_kind,p_revision_id);
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted activity revisions can be verified'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version is distinct from p_expected_version then raise exception using errcode='40001',message='revision changed; reload before recording verification'; end if;
 insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,evidence_reference,approved_by,approved_at,approved_payload_hash,review_notes,reviewed_at)
 values(rev.entity_id,rev.id,'verification','activity_verification',btrim(p_source_summary),p_status,p_reference,case when p_status='approved' then caller else null end,case when p_status='approved' then pg_catalog.now() else null end,case when p_status='approved' then private.club_payload_hash(rev.payload) else null end,null,pg_catalog.now());
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'verify',jsonb_build_object('kind',p_kind,'status',p_status));
end; $$;

create or replace function public.admin_reject_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer,p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); rev private.content_revisions%rowtype; reason text:=btrim(coalesce(p_reason,''));
begin
 if p_kind not in ('event','notice') or length(reason) not between 5 and 1000 then raise exception using errcode='22023',message='provide a short review reason'; end if;
 perform private.lock_activity_revision(p_kind,p_revision_id);
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted revisions can be rejected'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version is distinct from p_expected_version then raise exception using errcode='40001',message='revision changed; reload it first'; end if;
 update private.content_revisions set revision_state='rejected',decision_actor_id=caller,decided_at=pg_catalog.now(),rejection_reason=reason,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'reject',jsonb_build_object('reason',reason)); return p_expected_version;
end; $$;

create or replace function public.admin_set_activity_visibility(p_kind text,p_entity_id uuid,p_expected_public_version integer,p_operation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); ent private.content_entities%rowtype; slug_value text; v integer;
begin
 if p_kind is null or p_operation is null or p_kind not in ('event','notice') or p_operation not in ('unpublish','archive','unarchive') then raise exception using errcode='22023',message='invalid visibility operation'; end if;
 perform private.lock_club_entity(p_entity_id);
 select * into ent from private.content_entities where id=p_entity_id and content_kind=p_kind for update;
 if not found or ent.current_public_version is distinct from p_expected_public_version then raise exception using errcode='40001',message='content changed; reload before updating visibility'; end if;
 if p_kind='event' then select slug into slug_value from public.events where id=p_entity_id for update;
 else select slug into slug_value from public.notices where id=p_entity_id for update; end if;
 if not found then raise exception using errcode='P0002',message='published content not found'; end if;
 v:=ent.current_public_version+1;
 if p_kind='event' then
   if p_operation='unpublish' then update public.events set publication_state='unpublished',published_at=null,public_version=v where id=p_entity_id;
   elsif p_operation='archive' then update public.events set is_archived=true,public_version=v where id=p_entity_id;
   else update public.events set is_archived=false,public_version=v where id=p_entity_id; end if;
 else
   if p_operation='unpublish' then update public.notices set publication_state='unpublished',published_at=null,public_version=v where id=p_entity_id;
   elsif p_operation='archive' then update public.notices set is_archived=true,public_version=v where id=p_entity_id;
   else update public.notices set is_archived=false,public_version=v where id=p_entity_id; end if;
 end if;
 update private.content_entities set current_public_version=v where id=p_entity_id;
 insert into private.audit_events(actor_id,entity_id,action,changed_fields) values(caller,p_entity_id,p_kind||'_'||p_operation,jsonb_build_array(p_kind||' visibility'));
 return jsonb_build_object('entity_id',p_entity_id,'slug',slug_value,'public_version',v,'operation',p_operation);
end; $$;

create or replace function public.admin_save_site_settings_draft(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer,p_content jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype; entity private.content_entities%rowtype; v_payload jsonb;
begin
  v_payload:=jsonb_build_object('kind','site_content','schema_version',1,'content',p_content);
  if not private.site_content_payload_is_valid(v_payload,false) then raise exception using errcode='22023',message='site content is invalid'; end if;
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='site_content' for update;
  if not found then raise exception using errcode='P0002',message='settings revision not found'; end if;
  perform private.lock_club_entity(rev.entity_id);
  select * into entity from private.content_entities where id=rev.entity_id for update;
  if rev.revision_state<>'draft' then raise exception using errcode='55000',message='only a draft settings revision can be saved'; end if;
  if rev.revision_version is distinct from p_expected_version or rev.base_public_version is distinct from p_expected_public_version or entity.current_public_version is distinct from p_expected_public_version then raise exception using errcode='40001',message='site settings changed; reload before saving'; end if;
  update private.content_revisions set payload=v_payload,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'save','["site settings draft"]'::jsonb);
  return p_expected_version;
end; $$;

create or replace function public.admin_submit_site_settings_draft(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype; entity private.content_entities%rowtype;
begin
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='site_content' for update;
  if not found then raise exception using errcode='P0002',message='settings revision not found'; end if;
  perform private.lock_club_entity(rev.entity_id);
  select * into entity from private.content_entities where id=rev.entity_id for update;
  if rev.revision_state<>'draft' then raise exception using errcode='55000',message='only a draft settings revision can be submitted'; end if;
  if rev.revision_version is distinct from p_expected_version or rev.base_public_version is distinct from p_expected_public_version or entity.current_public_version is distinct from p_expected_public_version then raise exception using errcode='40001',message='site settings changed; reload before submitting'; end if;
  if not private.site_content_payload_is_valid(rev.payload,true) then raise exception using errcode='23514',message='association name, privacy version and public contact are required'; end if;
  update private.content_revisions set revision_state='submitted',submitted_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'submit','["site settings"]'::jsonb);
  return p_expected_version;
end; $$;

create or replace function public.admin_reopen_site_settings_draft(p_revision_id uuid,p_expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype;
begin
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='site_content' for update;
  if not found or rev.revision_state not in ('submitted','rejected') then raise exception using errcode='55000',message='only submitted or rejected settings can be reopened'; end if;
  perform private.lock_club_entity(rev.entity_id);
  if rev.revision_version is distinct from p_expected_version then raise exception using errcode='40001',message='settings changed; reload the current revision'; end if;
  update private.content_revisions set revision_state='draft',submitted_at=null,decision_actor_id=null,decided_at=null,rejection_reason=null,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'reopen','["site settings"]'::jsonb);
  return p_expected_version;
end; $$;

create or replace function public.admin_publish_site_settings_revision(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype; entity private.content_entities%rowtype; content_value jsonb; new_version integer;
begin
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='site_content' for update;
  if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted settings can be published'; end if;
  perform private.lock_club_entity(rev.entity_id);
  select * into entity from private.content_entities where id=rev.entity_id for update;
  if rev.revision_version is distinct from p_expected_version or rev.base_public_version is distinct from p_expected_public_version or entity.current_public_version is distinct from p_expected_public_version then raise exception using errcode='40001',message='settings changed; reload before publishing'; end if;
  if not private.site_content_payload_is_valid(rev.payload,true) then raise exception using errcode='23514',message='settings are missing required approved fields'; end if;
  content_value:=rev.payload->'content'; new_version:=entity.current_public_version+1;
  insert into public.site_content(id,content,singleton_key,publication_state,is_archived,public_version,published_at)
    values(entity.id,content_value,true,'published',false,new_version,pg_catalog.now())
    on conflict(id) do update set content=excluded.content,publication_state='published',is_archived=false,public_version=excluded.public_version,published_at=excluded.published_at;
  update private.content_entities set current_public_version=new_version,verification_state='verified' where id=entity.id;
  update private.content_revisions set revision_state='published',decision_actor_id=caller,decided_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id;
  insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,approved_by,approved_at)
    values(entity.id,rev.id,'approval','site_settings','Administrator publication decision','approved',caller,pg_catalog.now());
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,entity.id,rev.id,'settings_publish','["approved site settings"]'::jsonb);
  return jsonb_build_object('public_version',new_version);
end; $$;

commit;
