-- Forward-only fixes discovered by the Milestone 8 acceptance audit.
-- Preserve all approved snapshots, revisions, evidence, grants and policies.
begin;

grant usage on schema extensions to rdta_editorial_rpc_owner;

alter table public.notices add column summary text not null default '' check (length(summary)<=1000);
-- Legacy approved notices keep an empty summary until a reviewed revision supplies one.

create or replace function private.enforce_reviewed_club_publication() returns trigger language plpgsql security invoker set search_path = '' as $$
declare candidate private.content_revisions%rowtype; snapshot_payload jsonb; old_publication text := 'unpublished';
begin
  if current_user in ('postgres','supabase_admin') and current_setting('rdta.seed_mode',true)='on' then return new; end if;
  if new.publication_state <> 'published' then return new; end if;
  if tg_op='UPDATE' then
    old_publication:=old.publication_state;
    if old_publication='published'
      and row(new.name,new.slug,new.locality_id,new.address,new.phone_e164,new.whatsapp_e164,new.email_public,new.directions_url,new.description,new.joining_instructions,new.schedule,new.eligibility_text,new.coach_summary,new.cover_media_id,new.club_state,new.last_verified_on)
        is not distinct from row(old.name,old.slug,old.locality_id,old.address,old.phone_e164,old.whatsapp_e164,old.email_public,old.directions_url,old.description,old.joining_instructions,old.schedule,old.eligibility_text,old.coach_summary,old.cover_media_id,old.club_state,old.last_verified_on) then return new; end if;
  end if;
  snapshot_payload:=jsonb_build_object('kind','club','schema_version',1,'name',new.name,'slug',new.slug,'locality_id',new.locality_id,
    'address',new.address,'phone_e164',new.phone_e164,'whatsapp_e164',new.whatsapp_e164,'email_public',new.email_public,
    'directions_url',new.directions_url,'description',new.description,'joining_instructions',new.joining_instructions,
    'schedule',new.schedule,'eligibility_text',new.eligibility_text,'coach_summary',new.coach_summary,'cover_media_id',new.cover_media_id,
    'club_state',new.club_state,'last_verified_on',new.last_verified_on);
  select r.* into candidate from private.content_revisions r where r.entity_id=new.id and r.content_kind='club'
    and r.revision_state='submitted' and r.payload=snapshot_payload order by r.created_at desc limit 1;
  if candidate.id is null then
    if tg_op='INSERT' or old_publication<>'published' then
      raise exception using errcode='23514',message='publication requires a submitted reviewed club revision';
    end if;
    if row(new.name,new.slug,new.locality_id,new.address,new.phone_e164,new.whatsapp_e164,new.email_public,new.directions_url,new.description,new.joining_instructions,new.schedule,new.eligibility_text,new.coach_summary,new.cover_media_id,new.club_state,new.last_verified_on)
      is distinct from row(old.name,old.slug,old.locality_id,old.address,old.phone_e164,old.whatsapp_e164,old.email_public,old.directions_url,old.description,old.joining_instructions,old.schedule,old.eligibility_text,old.coach_summary,old.cover_media_id,old.club_state,old.last_verified_on) then
      raise exception using errcode='23514',message='material club changes require a submitted reviewed revision';
    end if;
    return new;
  end if;
  if not private.club_payload_is_valid(snapshot_payload,true) or not private.club_publication_requirements(candidate.id,snapshot_payload,(select e.fact_owner from private.content_entities e where e.id=new.id)) then
    raise exception using errcode='23514',message='verification, fact owner, contact permission and location permission are required for this revision';
  end if;
  return new;
end; $$;

create or replace function private.revision_payload_is_valid(p_kind text, p_schema_version smallint, p_payload jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare allowed_keys text[];
begin
  if jsonb_typeof(p_payload)<>'object' or p_payload->>'kind' is distinct from p_kind or p_payload->>'schema_version' is distinct from p_schema_version::text then return false; end if;
  allowed_keys:=case p_kind
    when 'locality' then array['kind','schema_version','label','slug','enabled']
    when 'club' then array['kind','schema_version','name','slug','locality_id','address','phone_e164','whatsapp_e164','email_public','directions_url','description','joining_instructions','schedule','eligibility_text','coach_summary','cover_media_id','club_state','last_verified_on']
    when 'event' then array['kind','schema_version','title','slug','summary','body','event_type','date_mode','starts_at','ends_at','start_on','end_on','timezone','venue','address','directions_url','eligibility_text','public_contact','event_state','status_note','registration_enabled','registration_url','registration_instructions','registration_deadline_at','cover_media_id']
    when 'notice' then array['kind','schema_version','title','slug','category','summary','body','issued_on','response_deadline_at','visibility_expires_at','official_links']
    when 'achievement' then array['kind','schema_version','title','slug','subject_type','approved_subject_name','event_name','date_precision','event_date','event_year','venue','category','result','description','media_id']
    when 'media_asset' then array['kind','schema_version','title','slug','caption','alt_text','is_decorative','category','image_date','available_variants']
    when 'site_content' then array['kind','schema_version','content'] else array[]::text[] end;
  return not exists(select 1 from pg_catalog.jsonb_object_keys(p_payload) as item(key) where not(item.key=any(allowed_keys))) and octet_length(p_payload::text)<=32768;
end; $$;

create or replace function private.activity_payload_is_valid(p_kind text, p_payload jsonb, p_strict boolean default false)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare p jsonb := p_payload; start_at timestamptz; end_at timestamptz; deadline timestamptz; start_day date; end_day date;
begin
  if p_kind not in ('event','notice') or not private.revision_payload_is_valid(p_kind, 1::smallint,p) then return false; end if;
  if octet_length(p::text)>32768 then return false; end if;
  if not p_strict then return true; end if;
  if p_kind='event' then
    if jsonb_typeof(p->'title') is distinct from 'string' or length(btrim(p->>'title')) not between 1 and 180
      or coalesce(p->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p->>'slug')>100
      or jsonb_typeof(p->'summary') is distinct from 'string' or length(btrim(p->>'summary')) not between 1 and 1000
      or jsonb_typeof(p->'body') is distinct from 'string' or length(btrim(p->>'body')) not between 1 and 12000
      or jsonb_typeof(p->'event_type') is distinct from 'string' or length(btrim(p->>'event_type')) not between 1 and 80
      or jsonb_typeof(p->'venue') is distinct from 'string' or length(btrim(p->>'venue')) not between 1 and 240
      or p->>'timezone' is distinct from 'Asia/Kolkata'
      or not (p->>'event_state'=any(array['scheduled','postponed','cancelled','completed']))
      or not (p->>'date_mode'=any(array['timed','all_day'])) or jsonb_typeof(p->'registration_enabled') is distinct from 'boolean'
      or nullif(btrim(p->>'public_contact'),'') is null
    then return false; end if;
    if p->>'date_mode'='timed' then
      if nullif(p->>'starts_at','') is null or nullif(p->>'start_on','') is not null or nullif(p->>'end_on','') is not null then return false; end if;
      start_at := (p->>'starts_at')::timestamptz;
      end_at := nullif(p->>'ends_at','')::timestamptz;
      deadline := nullif(p->>'registration_deadline_at','')::timestamptz;
      if end_at is not null and end_at<=start_at then return false; end if;
      if deadline is not null and deadline>start_at then return false; end if;
    else
      if nullif(p->>'starts_at','') is not null or nullif(p->>'ends_at','') is not null or nullif(p->>'start_on','') is null or nullif(p->>'end_on','') is null then return false; end if;
      start_day := (p->>'start_on')::date; end_day := (p->>'end_on')::date;
      deadline := nullif(p->>'registration_deadline_at','')::timestamptz;
      if end_day<start_day or (deadline is not null and deadline>(start_day::timestamp at time zone 'Asia/Kolkata')) then return false; end if;
    end if;
    if coalesce((p->>'registration_enabled')::boolean,false)
      and nullif(p->>'registration_url','') is null then return false; end if;
    if nullif(p->>'directions_url','') is not null and (not private.safe_activity_https_url(p->>'directions_url') or not (
      p->>'directions_url' ~ '^https://(maps\.google\.com|maps\.app\.goo\.gl|www\.google\.com/maps|google\.com/maps|maps\.apple\.com|www\.openstreetmap\.org/(search|directions)|openstreetmap\.org/(search|directions))([/?#]|$)')) then return false; end if;
    if nullif(p->>'registration_url','') is not null and not private.safe_activity_https_url(p->>'registration_url') then return false; end if;
    if length(coalesce(p->>'address',''))>500 or length(coalesce(p->>'eligibility_text',''))>1000 or length(coalesce(p->>'public_contact',''))>240 or length(coalesce(p->>'status_note',''))>1000 or length(coalesce(p->>'registration_instructions',''))>2000 then return false; end if;
    if nullif(p->>'cover_media_id','') is not null and not exists(select 1 from public.media_assets m where m.id=(p->>'cover_media_id')::uuid and m.publication_state='published' and not m.is_archived) then return false; end if;
    return true;
  end if;
  if jsonb_typeof(p->'title') is distinct from 'string' or length(btrim(p->>'title')) not between 1 and 180
    or coalesce(p->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p->>'slug')>100
    or jsonb_typeof(p->'summary') is distinct from 'string' or length(btrim(p->>'summary')) not between 1 and 1000
    or jsonb_typeof(p->'category') is distinct from 'string' or length(btrim(p->>'category')) not between 1 and 80
    or jsonb_typeof(p->'body') is distinct from 'string' or length(btrim(p->>'body')) not between 1 and 12000
    or nullif(p->>'issued_on','') is null then return false; end if;
  if p ? 'official_links' and (jsonb_typeof(p->'official_links')<>'array' or jsonb_array_length(p->'official_links')>10 or octet_length(p->'official_links'::text)>16384
    or exists(select 1 from jsonb_array_elements(p->'official_links') l where jsonb_typeof(l)<>'object' or l-array['label','url']::text[]<>'{}'::jsonb or jsonb_typeof(l->'label')<>'string'
      or length(btrim(l->>'label')) not between 1 and 120 or jsonb_typeof(l->'url')<>'string' or not private.safe_activity_https_url(l->>'url'))) then return false; end if;
  start_day := (p->>'issued_on')::date;
  if nullif(p->>'response_deadline_at','') is not null then deadline := (p->>'response_deadline_at')::timestamptz; end if;
  if nullif(p->>'visibility_expires_at','') is not null then deadline := (p->>'visibility_expires_at')::timestamptz; end if;
  return true;
exception when others then return false;
end; $$;

create or replace function private.enforce_activity_publication() returns trigger language plpgsql security invoker set search_path = '' as $$
declare record_id uuid; kind text := tg_table_name; candidate jsonb; fields_same boolean;
begin
  if current_user in ('postgres','supabase_admin') and current_setting('rdta.seed_mode',true)='on' then return new; end if;
  record_id := new.id;
  if tg_op='UPDATE' then
    if kind='events' then
      fields_same := row(new.title,new.slug,new.summary,new.body,new.event_type,new.date_mode,new.starts_at,new.ends_at,new.start_on,new.end_on,new.timezone,new.venue,new.address,new.directions_url,new.eligibility_text,new.public_contact,new.event_state,new.status_note,new.registration_enabled,new.registration_url,new.registration_instructions,new.registration_deadline_at,new.cover_media_id)
      is not distinct from row(old.title,old.slug,old.summary,old.body,old.event_type,old.date_mode,old.starts_at,old.ends_at,old.start_on,old.end_on,old.timezone,old.venue,old.address,old.directions_url,old.eligibility_text,old.public_contact,old.event_state,old.status_note,old.registration_enabled,old.registration_url,old.registration_instructions,old.registration_deadline_at,old.cover_media_id);
    else
      fields_same := row(new.title,new.slug,new.category,new.summary,new.body,new.issued_on,new.response_deadline_at,new.visibility_expires_at,new.official_links)
      is not distinct from row(old.title,old.slug,old.category,old.summary,old.body,old.issued_on,old.response_deadline_at,old.visibility_expires_at,old.official_links);
    end if;
    if fields_same then return new; end if;
  end if;
  if kind='events' then kind:='event'; else kind:='notice'; end if;
  select r.payload into candidate from private.content_revisions r where r.entity_id=record_id and r.content_kind=kind and r.revision_state='submitted'
    and private.activity_payload_is_valid(kind,r.payload,true) order by r.created_at desc limit 1;
  if candidate is null then raise exception using errcode='23514',message='publishing event or notice content requires a valid submitted revision'; end if;
  if kind='event' then candidate:=candidate||jsonb_build_object('starts_at',nullif(candidate->>'starts_at','')::timestamptz,'ends_at',nullif(candidate->>'ends_at','')::timestamptz,'registration_deadline_at',nullif(candidate->>'registration_deadline_at','')::timestamptz);
  else candidate:=candidate||jsonb_build_object('response_deadline_at',nullif(candidate->>'response_deadline_at','')::timestamptz,'visibility_expires_at',nullif(candidate->>'visibility_expires_at','')::timestamptz); end if;
  if kind='event' then
    if candidate is distinct from jsonb_build_object('kind','event','schema_version',1,
      'title',new.title,'slug',new.slug,'summary',new.summary,'body',new.body,'event_type',new.event_type,'date_mode',new.date_mode,
      'starts_at',new.starts_at,'ends_at',new.ends_at,'start_on',new.start_on,'end_on',new.end_on,'timezone',new.timezone,
      'venue',new.venue,'address',new.address,'directions_url',new.directions_url,'eligibility_text',new.eligibility_text,
      'public_contact',new.public_contact,'event_state',new.event_state,'status_note',new.status_note,'registration_enabled',new.registration_enabled,
      'registration_url',new.registration_url,'registration_instructions',new.registration_instructions,'registration_deadline_at',new.registration_deadline_at,
      'cover_media_id',new.cover_media_id) then raise exception using errcode='23514',message='event snapshot must match its submitted revision'; end if;
  else
    if candidate is distinct from jsonb_build_object('kind','notice','schema_version',1,
      'title',new.title,'slug',new.slug,'category',new.category,'summary',new.summary,'body',new.body,'issued_on',new.issued_on,
      'response_deadline_at',new.response_deadline_at,'visibility_expires_at',new.visibility_expires_at,'official_links',new.official_links) then raise exception using errcode='23514',message='notice snapshot must match its submitted revision'; end if;
  end if;
  return new;
end; $$;

create or replace function public.admin_publish_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); rev private.content_revisions%rowtype; ent private.content_entities%rowtype; p jsonb; next_version integer; published_slug text;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted revisions can be published'; end if;
 perform private.lock_club_entity(rev.entity_id);
 select * into ent from private.content_entities where id=rev.entity_id and content_kind=p_kind for update;
 if not found or rev.revision_version<>p_expected_version or rev.base_public_version<>p_expected_public_version or ent.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='public content changed; reload before publication'; end if;
 p:=rev.payload;
 if not private.activity_payload_is_valid(p_kind,p,true) then raise exception using errcode='23514',message='revision is missing required approved fields'; end if;
 if not exists(select 1 from private.content_evidence v where v.revision_id=rev.id and v.evidence_kind='verification' and v.evidence_scope='activity_verification' and v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(rev.payload)) then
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

create or replace function public.search_public_events(p_group text default 'upcoming',p_page integer default 1,p_page_size integer default 12)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare grp text:=case when p_group in ('upcoming','ongoing','started','past','cancelled','postponed') then p_group else 'upcoming' end;
 pg integer:=greatest(1,least(coalesce(p_page,1),100000)); sz integer:=greatest(1,least(coalesce(p_page_size,12),24)); total bigint; rows jsonb;
begin
  with eligible as (
    select e.*,
      case when e.date_mode='timed' then e.starts_at else (e.start_on::timestamp at time zone 'Asia/Kolkata') end as effective_start,
      case when e.date_mode='timed' then e.ends_at else ((e.end_on+1)::timestamp at time zone 'Asia/Kolkata') end as effective_end
    from public.events e where e.publication_state='published' and not e.is_archived
  ), selected as (
    select * from eligible e where
      (grp='cancelled' and e.event_state='cancelled') or (grp='postponed' and e.event_state='postponed') or
      (grp='upcoming' and e.event_state='scheduled' and e.effective_start>statement_timestamp()) or
      (grp='ongoing' and e.event_state='scheduled' and e.effective_start<=statement_timestamp() and e.effective_end is not null and e.effective_end>statement_timestamp()) or
      (grp='started' and e.event_state='scheduled' and e.effective_start<=statement_timestamp() and e.effective_end is null) or
      (grp='past' and e.event_state='scheduled' and e.effective_end is not null and e.effective_end<=statement_timestamp()) or
      (grp='past' and e.event_state='completed')
  ) select count(*) into total from selected;
  with eligible as (
    select e.*,case when e.date_mode='timed' then e.starts_at else (e.start_on::timestamp at time zone 'Asia/Kolkata') end effective_start,
      case when e.date_mode='timed' then e.ends_at else ((e.end_on+1)::timestamp at time zone 'Asia/Kolkata') end effective_end
    from public.events e where e.publication_state='published' and not e.is_archived
  ), selected as (
    select * from eligible e where
      (grp='cancelled' and e.event_state='cancelled') or (grp='postponed' and e.event_state='postponed') or
      (grp='upcoming' and e.event_state='scheduled' and e.effective_start>statement_timestamp()) or
      (grp='ongoing' and e.event_state='scheduled' and e.effective_start<=statement_timestamp() and e.effective_end is not null and e.effective_end>statement_timestamp()) or
      (grp='started' and e.event_state='scheduled' and e.effective_start<=statement_timestamp() and e.effective_end is null) or
      (grp='past' and e.event_state='scheduled' and e.effective_end is not null and e.effective_end<=statement_timestamp()) or
      (grp='past' and e.event_state='completed')
  ) select coalesce(jsonb_agg(to_jsonb(page_rows) order by case when grp='past' then -extract(epoch from page_rows.effective_start) else extract(epoch from page_rows.effective_start) end, page_rows.id),'[]'::jsonb) into rows from (
    select id,title,slug,summary,body,event_type,date_mode,starts_at,ends_at,start_on,end_on,timezone,venue,address,directions_url,eligibility_text,public_contact,
      event_state,status_note,registration_enabled,registration_url,registration_instructions,registration_deadline_at,cover_media_id,is_archived,publication_state,updated_at,effective_start,effective_end
    from selected order by case when grp='past' then -extract(epoch from effective_start) else extract(epoch from effective_start) end, id
    offset (pg-1)*sz limit sz
  ) page_rows;
  return jsonb_build_object('items',rows,'totalCount',total,'page',pg,'pageSize',sz,'group',grp,'asOf',statement_timestamp());
end; $$;

create or replace function public.search_public_notices(p_view text default 'current',p_page integer default 1,p_page_size integer default 12)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare vw text:=case when p_view in ('current','archive') then p_view else 'current' end;
 pg integer:=greatest(1,least(coalesce(p_page,1),100000)); sz integer:=greatest(1,least(coalesce(p_page_size,12),24)); total bigint; rows jsonb;
begin
  select count(*) into total from public.notices n where n.publication_state='published' and
    ((vw='current' and not n.is_archived and (n.visibility_expires_at is null or n.visibility_expires_at>statement_timestamp())) or
     (vw='archive' and (n.is_archived or n.visibility_expires_at<=statement_timestamp())));
  select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.issued_on desc,page_rows.id),'[]'::jsonb) into rows from (
    select id,title,slug,category,summary,body,official_links,issued_on,response_deadline_at,visibility_expires_at,is_archived,updated_at
    from public.notices n where n.publication_state='published' and
      ((vw='current' and not n.is_archived and (n.visibility_expires_at is null or n.visibility_expires_at>statement_timestamp())) or
       (vw='archive' and (n.is_archived or n.visibility_expires_at<=statement_timestamp())))
    order by n.issued_on desc,n.id offset (pg-1)*sz limit sz
  ) page_rows;
  return jsonb_build_object('items',rows,'totalCount',total,'page',pg,'pageSize',sz,'view',vw,'asOf',statement_timestamp());
end; $$;

commit;
