-- Purpose-built, session-authorized club revision workflow. Private tables stay
-- outside the Data API; public snapshots are changed only by the publish RPC.
begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

alter table private.content_revisions
  add column revision_version integer not null default 1 check (revision_version > 0),
  add column updated_at timestamptz not null default now();
alter table private.content_evidence
  add column approved_payload_hash text check (approved_payload_hash is null or approved_payload_hash ~ '^[0-9a-f]{64}$');

alter table private.audit_events drop constraint audit_events_action_check;
alter table private.audit_events add constraint audit_events_action_check check (action in (
  'create','save','submit','publish','reject','reopen','verify','unpublish','archive','withdraw','staff_change'
));

create function private.club_schedule_is_valid(p jsonb) returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare day_key text; slot_value jsonb; start_value text; end_value text; day_value jsonb; range_parts text[];
begin
  if jsonb_typeof(p)<>'object' or octet_length(p::text)>4096
    or p - array['monday','tuesday','wednesday','thursday','friday','saturday','sunday','note']::text[] <> '{}'::jsonb then return false; end if;
  if p ? 'note' and (jsonb_typeof(p->'note')<>'string' or length(p->>'note')>500) then return false; end if;
  foreach day_key in array array['monday','tuesday','wednesday','thursday','friday','saturday','sunday'] loop
    day_value:=p->day_key;
    if day_value is null then continue; end if;
    if jsonb_typeof(day_value)<>'array' or jsonb_array_length(day_value)>8 then return false; end if;
    for slot_value in select value from jsonb_array_elements(day_value) loop
      if jsonb_typeof(slot_value)='string' then
        if (slot_value #>> '{}') !~* '^([01][0-9]|2[0-3]):[0-5][0-9]\s*(-|–|to)\s*([01][0-9]|2[0-3]):[0-5][0-9]$' then return false; end if;
        range_parts:=regexp_match(slot_value #>> '{}','^(([01][0-9]|2[0-3]):[0-5][0-9])\s*(-|–|to)\s*(([01][0-9]|2[0-3]):[0-5][0-9])$','i');
        if range_parts[1]>=range_parts[4] then return false; end if;
      elsif jsonb_typeof(slot_value)='object' then
        if slot_value ? 'start_time' and slot_value ? 'end_time' and slot_value-'start_time'-'end_time'='{}'::jsonb then
          start_value:=slot_value->>'start_time'; end_value:=slot_value->>'end_time';
        elsif slot_value ? 'start' and slot_value ? 'end' and slot_value-'start'-'end'='{}'::jsonb then
          start_value:=slot_value->>'start'; end_value:=slot_value->>'end';
        else return false; end if;
        if start_value !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or end_value !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or start_value>=end_value then return false; end if;
      else return false; end if;
    end loop;
  end loop;
  return true;
end; $$;

create or replace function private.club_payload_is_valid(p jsonb, p_strict boolean default false)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare locality_uuid uuid; media_uuid uuid; verification_date date;
begin
  if not private.revision_payload_is_valid('club', 1, p)
     or jsonb_typeof(p -> 'name') is distinct from 'string'
     or length(btrim(p ->> 'name')) > 160
     or jsonb_typeof(p -> 'slug') is distinct from 'string'
     or (p ->> 'slug') !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or length(p ->> 'slug') > 100
     or jsonb_typeof(p -> 'address') is distinct from 'string'
     or length(p ->> 'address') > 500
     or (p ? 'club_state' and p ->> 'club_state' not in ('active','inactive'))
     or (p ? 'phone_e164' and p ->> 'phone_e164' is not null and (p ->> 'phone_e164') !~ '^\+[1-9][0-9]{7,14}$')
     or (p ? 'whatsapp_e164' and p ->> 'whatsapp_e164' is not null and (p ->> 'whatsapp_e164') !~ '^\+[1-9][0-9]{7,14}$')
     or (p ? 'email_public' and p ->> 'email_public' is not null and (p ->> 'email_public') !~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$')
     or (p ? 'directions_url' and p ->> 'directions_url' is not null and (length(p ->> 'directions_url') > 2048 or p ->> 'directions_url' !~ '^https://(maps\.google\.com|maps\.app\.goo\.gl|www\.google\.com/maps|google\.com/maps|www\.openstreetmap\.org|openstreetmap\.org/(search|directions)|maps\.apple\.com)(/|\?|$)'))
     or (p ? 'description' and p -> 'description' <> 'null'::jsonb and (jsonb_typeof(p -> 'description') <> 'string' or length(p ->> 'description') > 4000))
     or (p ? 'joining_instructions' and p -> 'joining_instructions' <> 'null'::jsonb and (jsonb_typeof(p -> 'joining_instructions') <> 'string' or length(p ->> 'joining_instructions') > 2000))
     or (p ? 'eligibility_text' and p -> 'eligibility_text' <> 'null'::jsonb and (jsonb_typeof(p -> 'eligibility_text') <> 'string' or length(p ->> 'eligibility_text') > 1000))
     or (p ? 'coach_summary' and p -> 'coach_summary' <> 'null'::jsonb and (jsonb_typeof(p -> 'coach_summary') <> 'string' or length(p ->> 'coach_summary') > 1000))
     or (p ? 'schedule' and p -> 'schedule' <> 'null'::jsonb and not private.club_schedule_is_valid(p -> 'schedule'))
     or (p ? 'cover_media_id' and p ->> 'cover_media_id' is not null and p ->> 'cover_media_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
     or jsonb_typeof(p -> 'locality_id') is distinct from 'string'
     or jsonb_typeof(p -> 'club_state') is distinct from 'string'
     or p ->> 'last_verified_on' is null
     or (p ->> 'last_verified_on' <> '' and p ->> 'last_verified_on' !~ '^\d{4}-\d{2}-\d{2}$') then
    return false;
  end if;
  begin
    if nullif(p ->> 'locality_id','') is not null then locality_uuid := (p ->> 'locality_id')::uuid; end if;
    if nullif(p ->> 'last_verified_on','') is not null then verification_date := (p ->> 'last_verified_on')::date; end if;
    if p ->> 'cover_media_id' is not null then media_uuid := (p ->> 'cover_media_id')::uuid; end if;
  exception when others then return false;
  end;
  if verification_date is not null and verification_date::text <> p ->> 'last_verified_on' then return false; end if;
  if p_strict then
    if length(btrim(p ->> 'name')) not between 1 and 160
       or length(btrim(p ->> 'address')) not between 1 and 500
       or locality_uuid is null or verification_date is null
       or verification_date > (pg_catalog.now() at time zone 'Asia/Kolkata')::date
       or (p ->> 'club_state') not in ('active','inactive')
       or (nullif(p ->> 'phone_e164','') is null and nullif(p ->> 'whatsapp_e164','') is null and nullif(p ->> 'email_public','') is null)
       or not exists (select 1 from public.localities l where l.id = locality_uuid and l.enabled) then return false; end if;
    if media_uuid is not null and not exists (
      select 1 from public.media_assets m where m.id = media_uuid and m.publication_state = 'published'
    ) then return false; end if;
  end if;
  return true;
end;
$$;

-- Replace the foundation's envelope check with bounded club payload typing.
create or replace function private.revision_payload_is_valid(p_kind text, p_schema_version smallint, p_payload jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare allowed_keys text[];
begin
  if jsonb_typeof(p_payload) <> 'object'
    or p_payload ->> 'kind' is distinct from p_kind
    or p_payload ->> 'schema_version' is distinct from p_schema_version::text then return false; end if;
  allowed_keys := case p_kind
    when 'locality' then array['kind','schema_version','label','slug','enabled']
    when 'club' then array['kind','schema_version','name','slug','locality_id','address','phone_e164','whatsapp_e164','email_public','directions_url','description','joining_instructions','schedule','eligibility_text','coach_summary','cover_media_id','club_state','last_verified_on']
    when 'event' then array['kind','schema_version','title','slug','summary','body','event_type','date_mode','starts_at','ends_at','start_on','end_on','timezone','venue','address','directions_url','eligibility_text','public_contact','event_state','status_note','registration_enabled','registration_url','registration_instructions','registration_deadline_at','cover_media_id']
    when 'notice' then array['kind','schema_version','title','slug','category','body','issued_on','response_deadline_at','visibility_expires_at']
    when 'achievement' then array['kind','schema_version','title','slug','subject_type','approved_subject_name','event_name','date_precision','event_date','event_year','venue','category','result','description','media_id']
    when 'media_asset' then array['kind','schema_version','title','slug','caption','alt_text','is_decorative','category','image_date','available_variants']
    when 'site_content' then array['kind','schema_version','content'] else array[]::text[] end;
  if exists (select 1 from pg_catalog.jsonb_object_keys(p_payload) k(key) where not (k.key = any (allowed_keys))) then return false; end if;
  if p_kind = 'club' then
    return jsonb_typeof(p_payload -> 'name') is not distinct from 'string'
      and jsonb_typeof(p_payload -> 'slug') is not distinct from 'string'
      and jsonb_typeof(p_payload -> 'locality_id') is not distinct from 'string'
      and jsonb_typeof(p_payload -> 'address') is not distinct from 'string'
      and jsonb_typeof(p_payload -> 'last_verified_on') is not distinct from 'string'
      and octet_length(p_payload::text) <= 32768;
  end if;
  return octet_length(p_payload::text) <= 32768;
end;
$$;

create function private.require_editor() returns uuid language plpgsql stable security invoker set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null or coalesce(auth.jwt() ->> 'aal','aal1') <> 'aal2'
    or not exists (select 1 from private.staff_accounts s where s.auth_user_id = caller and s.is_active and s.role in ('editor','admin'))
  then raise exception using errcode='42501', message='active AAL2 editor required'; end if;
  return caller;
end; $$;

create function private.require_admin() returns uuid language plpgsql stable security invoker set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null or coalesce(auth.jwt() ->> 'aal','aal1') <> 'aal2'
    or not exists (select 1 from private.staff_accounts s where s.auth_user_id = caller and s.is_active and s.role = 'admin')
  then raise exception using errcode='42501', message='active AAL2 administrator required'; end if;
  return caller;
end; $$;

create function private.lock_club_entity(p_entity_id uuid) returns void language plpgsql volatile security invoker set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_entity_id::text,7403202606));
end; $$;

create function private.club_revision_immutable_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' then raise exception using errcode='55000', message='club revision history is retained'; end if;
  if old.revision_state = 'published' then raise exception using errcode='55000', message='published revisions are immutable'; end if;
  if old.revision_state = 'submitted' and (new.payload is distinct from old.payload or new.base_public_version <> old.base_public_version or new.author_id <> old.author_id) then
    raise exception using errcode='55000', message='submitted revisions are frozen until reopened';
  end if;
  if new.revision_state not in (old.revision_state, 'draft','submitted','rejected','published') then
    raise exception using errcode='23514', message='invalid revision transition';
  end if;
  return new;
end; $$;
create trigger club_revision_immutable before update or delete on private.content_revisions
for each row when (old.content_kind = 'club') execute function private.club_revision_immutable_guard();

create function private.club_payload_hash(p jsonb) returns text language sql immutable set search_path = '' as $$
  select pg_catalog.encode(extensions.digest(p::text, 'sha256'), 'hex')
$$;

-- Non-login owner for a small set of explicit RPCs. No table grants go to API roles.
do $role$ begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname='rdta_editorial_rpc_owner') then create role rdta_editorial_rpc_owner nologin noinherit; end if;
end $role$;
-- Keep function ownership maintainable by the trusted migration owner on
-- PostgreSQL 17, including later CREATE OR REPLACE migrations.
grant rdta_editorial_rpc_owner to postgres with inherit true, set true;
alter role rdta_editorial_rpc_owner bypassrls;
grant usage on schema public, private, auth to rdta_editorial_rpc_owner;
-- Ownership transfer requires CREATE on the containing schema; remove it
-- after the functions are assigned so the runtime owner cannot add objects.
grant create on schema public, private to rdta_editorial_rpc_owner;
grant select on private.staff_accounts, private.content_entities, private.content_revisions, private.content_evidence to rdta_editorial_rpc_owner;
grant insert, update on private.content_entities, private.content_revisions to rdta_editorial_rpc_owner;
grant insert on private.content_evidence, private.audit_events to rdta_editorial_rpc_owner;
grant update on private.content_evidence to rdta_editorial_rpc_owner;
grant select, insert, update on public.clubs to rdta_editorial_rpc_owner;
grant select on public.localities, public.media_assets to rdta_editorial_rpc_owner;
grant execute on function auth.uid(), auth.jwt() to rdta_editorial_rpc_owner;
grant execute on function extensions.digest(text,text) to rdta_editorial_rpc_owner;
grant execute on function private.revision_payload_is_valid(text,smallint,jsonb), private.club_payload_is_valid(jsonb,boolean), private.club_payload_hash(jsonb) to rdta_editorial_rpc_owner;
grant execute on function private.club_schedule_is_valid(jsonb) to rdta_editorial_rpc_owner;
grant execute on function private.lock_club_entity(uuid) to rdta_editorial_rpc_owner;

create function public.editor_list_club_revisions() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); result jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'entity_id',r.entity_id,'revision_number',r.revision_number,'revision_version',r.revision_version,
    'state',r.revision_state,'name',r.payload->>'name','slug',r.payload->>'slug','base_public_version',r.base_public_version,
    'current_public_version',e.current_public_version,'created_at',r.created_at,'updated_at',r.updated_at,'submitted_at',r.submitted_at,
    'rejection_reason',case when r.revision_state='rejected' then r.rejection_reason else null end,
    'approval_state',exists(select 1 from private.content_evidence v where v.revision_id=r.id and v.evidence_kind='verification' and v.permission_status='approved' and v.approved_payload_hash=private.club_payload_hash(r.payload))
  ) order by r.created_at desc), '[]'::jsonb) into result
  from private.content_revisions r join private.content_entities e on e.id=r.entity_id
  where r.content_kind='club';
  return result;
end; $$;

create function public.editor_read_club_revision(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); result jsonb;
begin
  select jsonb_build_object('id',r.id,'entity_id',r.entity_id,'payload',r.payload,'fact_owner',e.fact_owner,
    'locality', (select l.label from public.localities l where l.id=case when r.payload->>'locality_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then (r.payload->>'locality_id')::uuid else null end),
    'revision_number',r.revision_number,'revision_version',r.revision_version,'state',r.revision_state,
    'base_public_version',r.base_public_version,'current_public_version',e.current_public_version,
    'created_at',r.created_at,'updated_at',r.updated_at,'submitted_at',r.submitted_at,'rejection_reason',r.rejection_reason,
    'approval_state',exists(select 1 from private.content_evidence v where v.revision_id=r.id and v.evidence_kind='verification' and v.permission_status='approved' and v.approved_payload_hash=private.club_payload_hash(r.payload)))
  into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id
  where r.id=p_revision_id and r.content_kind='club';
  if result is null then raise exception using errcode='P0002',message='revision not found'; end if;
  return result;
end; $$;

create function public.admin_read_club_review(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); result jsonb;
begin
  select jsonb_build_object('revision_id',r.id,'entity_id',r.entity_id,'revision_version',r.revision_version,'state',r.revision_state,
    'evidence',coalesce((select jsonb_agg(jsonb_build_object('kind',v.evidence_kind,'summary',v.source_summary,'reference',v.evidence_reference,'status',v.permission_status,'approved_at',v.approved_at,'matches_current_revision',v.approved_payload_hash=private.club_payload_hash(r.payload)) order by v.created_at desc)
      from private.content_evidence v where v.revision_id=r.id), '[]'::jsonb))
  into result from private.content_revisions r where r.id=p_revision_id and r.content_kind='club';
  if result is null then raise exception using errcode='P0002',message='revision not found'; end if;
  return result;
end; $$;

create function public.editor_create_club_draft(p_entity_id uuid, p_payload jsonb, p_fact_owner text, p_expected_public_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); entity_uuid uuid; base_version integer; next_number integer; revision_uuid uuid;
begin
  if p_fact_owner is null or length(btrim(p_fact_owner)) not between 1 and 160 then raise exception using errcode='22023',message='a private fact owner is required'; end if;
  if not private.club_payload_is_valid(p_payload,false) then raise exception using errcode='22023',message='invalid club draft payload'; end if;
  if p_entity_id is null then
    if p_expected_public_version is not null then raise exception using errcode='22023',message='new club drafts do not have a public base version'; end if;
    insert into private.content_entities(content_kind,fact_owner,verification_state) values('club',btrim(p_fact_owner),'pending') returning id into entity_uuid;
    base_version := 0;
  else
    entity_uuid := p_entity_id;
    perform private.lock_club_entity(entity_uuid);
    select current_public_version into base_version from private.content_entities where id=entity_uuid and content_kind='club' for update;
    if not found then raise exception using errcode='P0002',message='club not found'; end if;
    if p_expected_public_version is null or base_version<>p_expected_public_version then raise exception using errcode='40001',message='public club changed; reload it before creating a revision'; end if;
    update private.content_entities set fact_owner=btrim(p_fact_owner),verification_state='pending' where id=entity_uuid;
  end if;
  select coalesce(max(revision_number),0)+1 into next_number from private.content_revisions where entity_id=entity_uuid;
  insert into private.content_revisions(entity_id,content_kind,schema_version,payload,base_public_version,revision_number,author_id)
    values(entity_uuid,'club',1,p_payload,base_version,next_number,caller) returning id into revision_uuid;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,entity_uuid,revision_uuid,'create','["club draft"]'::jsonb);
  return jsonb_build_object('id',revision_uuid,'entity_id',entity_uuid,'revision_number',next_number,'revision_version',1);
exception when unique_violation then raise exception using errcode='23505',message='an open revision already exists for this club';
end; $$;

create function public.editor_save_club_draft(p_revision_id uuid,p_expected_version integer,p_payload jsonb,p_fact_owner text)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); revision private.content_revisions%rowtype; entity_version integer; revision_entity_id uuid;
begin
  if p_expected_version is null or p_expected_version<1 or p_fact_owner is null or length(btrim(p_fact_owner)) not between 1 and 160 or not private.club_payload_is_valid(p_payload,false) then
    raise exception using errcode='22023',message='invalid draft or fact owner'; end if;
  select entity_id into revision_entity_id from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(revision_entity_id);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if not found or revision.revision_state<>'draft' then raise exception using errcode='55000',message='only a draft can be saved; reopen a rejected revision first'; end if;
  if revision.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload the current content'; end if;
  update private.content_revisions set payload=p_payload, revision_state='draft', rejection_reason=null, submitted_at=null,
    revision_version=revision_version+1, updated_at=pg_catalog.now() where id=p_revision_id returning revision_version into p_expected_version;
  update private.content_entities set fact_owner=btrim(p_fact_owner),verification_state='pending' where id=revision.entity_id returning current_public_version into entity_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'save','["club draft"]'::jsonb);
  return p_expected_version;
end; $$;

create function public.editor_submit_club_revision(p_revision_id uuid,p_expected_version integer) returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); revision private.content_revisions%rowtype; revision_entity_id uuid;
begin
  if p_expected_version is null or p_expected_version<1 then raise exception using errcode='22023',message='expected revision version is required'; end if;
  select entity_id into revision_entity_id from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(revision_entity_id);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if not found or revision.revision_state<>'draft' then raise exception using errcode='55000',message='only a draft can be submitted'; end if;
  if revision.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload the current content'; end if;
  if not private.club_payload_is_valid(revision.payload,true) or not exists(select 1 from private.content_entities e where e.id=revision.entity_id and nullif(btrim(e.fact_owner),'') is not null) then
    raise exception using errcode='23514',message='club is missing required verified public facts or a private fact owner'; end if;
  update private.content_revisions set revision_state='submitted',submitted_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now()
    where id=p_revision_id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'submit','["club revision"]'::jsonb);
  return p_expected_version;
end; $$;

create function public.editor_reopen_club_revision(p_revision_id uuid,p_expected_version integer) returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); revision private.content_revisions%rowtype; revision_entity_id uuid;
begin
  if p_expected_version is null or p_expected_version<1 then raise exception using errcode='22023',message='expected revision version is required'; end if;
  select entity_id into revision_entity_id from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(revision_entity_id);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if not found or revision.revision_state not in ('submitted','rejected') then raise exception using errcode='55000',message='only submitted or rejected revisions can be reopened'; end if;
  if revision.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload the current content'; end if;
  update private.content_revisions set revision_state='draft',submitted_at=null,decision_actor_id=null,decided_at=null,rejection_reason=null,
    revision_version=revision_version+1,updated_at=pg_catalog.now() where id=p_revision_id returning revision_version into p_expected_version;
  update private.content_entities set verification_state='pending' where id=revision.entity_id;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'reopen','["club revision"]'::jsonb);
  return p_expected_version;
end; $$;

create function public.admin_record_club_verification(p_revision_id uuid,p_expected_version integer,p_source_summary text,p_reference text default null) returns void language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); revision private.content_revisions%rowtype; revision_entity_id uuid;
begin
  if p_expected_version is null or p_expected_version<1 then raise exception using errcode='22023',message='expected revision version is required'; end if;
  select entity_id into revision_entity_id from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(revision_entity_id);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if not found or revision.revision_state<>'submitted' then raise exception using errcode='55000',message='verification can be recorded only for submitted revisions'; end if;
  if revision.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload the current content'; end if;
  if p_source_summary is null or length(btrim(p_source_summary)) not between 1 and 1000 or (p_reference is not null and length(p_reference)>1000) then raise exception using errcode='22023',message='verification summary is invalid'; end if;
  insert into private.content_evidence(entity_id,revision_id,evidence_kind,source_summary,permission_status,evidence_reference,approved_by,approved_at,approved_payload_hash)
    values(revision.entity_id,revision.id,'verification',btrim(p_source_summary),'approved',nullif(btrim(p_reference),''),caller,pg_catalog.now(),private.club_payload_hash(revision.payload));
  update private.content_entities set verification_state='verified' where id=revision.entity_id;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'verify','["club verification"]'::jsonb);
end; $$;

create function public.admin_reject_club_revision(p_revision_id uuid,p_expected_version integer,p_reason text) returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); revision private.content_revisions%rowtype; revision_entity_id uuid;
begin
  if p_expected_version is null or p_expected_version<1 then raise exception using errcode='22023',message='expected revision version is required'; end if;
  select entity_id into revision_entity_id from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(revision_entity_id);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if not found or revision.revision_state<>'submitted' then raise exception using errcode='55000',message='only a submitted revision can be rejected'; end if;
  if revision.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload the current content'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='a rejection reason is required'; end if;
  update private.content_revisions set revision_state='rejected',rejection_reason=btrim(p_reason),decision_actor_id=caller,decided_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now()
    where id=p_revision_id returning revision_version into p_expected_version;
  update private.content_entities set verification_state='rejected' where id=revision.entity_id;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'reject',pg_catalog.jsonb_build_object('revision_state','rejected','reason',btrim(p_reason)));
  return p_expected_version;
end; $$;

create function public.admin_publish_club_revision(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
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
  values(entity.id,revision.payload->>'name',revision.payload->>'slug',(revision.payload->>'locality_id')::uuid,revision.payload->>'address',revision.payload->>'phone_e164',revision.payload->>'whatsapp_e164',revision.payload->>'email_public',revision.payload->>'directions_url',revision.payload->>'description',revision.payload->>'joining_instructions',revision.payload->'schedule',revision.payload->>'eligibility_text',revision.payload->>'coach_summary',nullif(revision.payload->>'cover_media_id','')::uuid,revision.payload->>'club_state',(revision.payload->>'last_verified_on')::date,'published',coalesce((select c.is_archived from public.clubs c where c.id=entity.id),false),new_version,pg_catalog.now())
  on conflict(id) do update set name=excluded.name,slug=excluded.slug,locality_id=excluded.locality_id,address=excluded.address,phone_e164=excluded.phone_e164,whatsapp_e164=excluded.whatsapp_e164,email_public=excluded.email_public,directions_url=excluded.directions_url,description=excluded.description,joining_instructions=excluded.joining_instructions,schedule=excluded.schedule,eligibility_text=excluded.eligibility_text,coach_summary=excluded.coach_summary,cover_media_id=excluded.cover_media_id,club_state=excluded.club_state,last_verified_on=excluded.last_verified_on,publication_state='published',is_archived=excluded.is_archived,public_version=excluded.public_version,published_at=excluded.published_at;
  update private.content_entities set current_public_version=new_version,verification_state='verified' where id=entity.id;
  update private.content_revisions set revision_state='published',decision_actor_id=caller,decided_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=revision.id;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,entity.id,revision.id,'publish','["club public snapshot"]'::jsonb);
  return jsonb_build_object('entity_id',entity.id,'slug',revision.payload->>'slug','old_slug',old_slug,'public_version',new_version);
end; $$;

create function public.admin_set_club_visibility(p_entity_id uuid,p_expected_public_version integer,p_operation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); entity private.content_entities%rowtype; slug_value text; new_version integer;
begin
  if p_operation not in ('unpublish','archive') then raise exception using errcode='22023',message='invalid visibility operation'; end if;
  if p_expected_public_version is null or p_expected_public_version<1 then raise exception using errcode='22023',message='expected public version is required'; end if;
  perform private.lock_club_entity(p_entity_id);
  select * into entity from private.content_entities where id=p_entity_id and content_kind='club' for update;
  if not found then raise exception using errcode='P0002',message='club not found'; end if;
  if entity.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='club changed; reload current content'; end if;
  select slug into slug_value from public.clubs where id=p_entity_id and publication_state='published' for update;
  if not found then raise exception using errcode='55000',message='club is not currently published'; end if;
  new_version:=entity.current_public_version+1;
  if p_operation='unpublish' then
    update public.clubs set publication_state='unpublished',published_at=null,public_version=new_version where id=p_entity_id;
  else
    update public.clubs set is_archived=true,public_version=new_version where id=p_entity_id;
  end if;
  update private.content_entities set current_public_version=new_version where id=p_entity_id;
  insert into private.audit_events(actor_id,entity_id,action,changed_fields) values(caller,p_entity_id,p_operation,'["club visibility"]'::jsonb);
  return jsonb_build_object('entity_id',p_entity_id,'slug',slug_value,'public_version',new_version,'operation',p_operation);
end; $$;

alter function private.require_editor() owner to rdta_editorial_rpc_owner;
alter function private.require_admin() owner to rdta_editorial_rpc_owner;
alter function public.editor_list_club_revisions() owner to rdta_editorial_rpc_owner;
alter function public.editor_read_club_revision(uuid) owner to rdta_editorial_rpc_owner;
alter function public.admin_read_club_review(uuid) owner to rdta_editorial_rpc_owner;
alter function public.editor_create_club_draft(uuid,jsonb,text,integer) owner to rdta_editorial_rpc_owner;
alter function public.editor_save_club_draft(uuid,integer,jsonb,text) owner to rdta_editorial_rpc_owner;
alter function public.editor_submit_club_revision(uuid,integer) owner to rdta_editorial_rpc_owner;
alter function public.editor_reopen_club_revision(uuid,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_record_club_verification(uuid,integer,text,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_reject_club_revision(uuid,integer,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_publish_club_revision(uuid,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_set_club_visibility(uuid,integer,text) owner to rdta_editorial_rpc_owner;

revoke all on function private.require_editor(),private.require_admin() from public,anon,authenticated,service_role;
revoke all on function public.editor_list_club_revisions(),public.editor_read_club_revision(uuid),public.admin_read_club_review(uuid),
 public.editor_create_club_draft(uuid,jsonb,text,integer),public.editor_save_club_draft(uuid,integer,jsonb,text),
 public.editor_submit_club_revision(uuid,integer),public.editor_reopen_club_revision(uuid,integer),
 public.admin_record_club_verification(uuid,integer,text,text),public.admin_reject_club_revision(uuid,integer,text),
 public.admin_publish_club_revision(uuid,integer,integer),public.admin_set_club_visibility(uuid,integer,text)
from public,anon,authenticated,service_role;
grant execute on function public.editor_list_club_revisions(),public.editor_read_club_revision(uuid),
 public.editor_create_club_draft(uuid,jsonb,text,integer),public.editor_save_club_draft(uuid,integer,jsonb,text),
 public.editor_submit_club_revision(uuid,integer),public.editor_reopen_club_revision(uuid,integer),
 public.admin_read_club_review(uuid),public.admin_record_club_verification(uuid,integer,text,text),
 public.admin_reject_club_revision(uuid,integer,text),public.admin_publish_club_revision(uuid,integer,integer),
 public.admin_set_club_visibility(uuid,integer,text) to authenticated;
revoke create on schema public, private from rdta_editorial_rpc_owner;

commit;
