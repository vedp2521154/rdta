begin;

alter table private.content_evidence drop constraint if exists content_evidence_evidence_scope_check;
alter table private.content_evidence add constraint content_evidence_evidence_scope_check check(evidence_scope in ('general','verification','contact_permission','location_permission','site_settings','activity_verification'));
alter table private.audit_events drop constraint if exists audit_events_action_check;
alter table private.audit_events add constraint audit_events_action_check check(action in (
 'create','save','submit','publish','reject','reopen','verify','unpublish','archive','unarchive','withdraw','staff_change','locality_change','settings_publish',
 'event_publish','notice_publish','event_unpublish','notice_unpublish','event_archive','notice_archive','event_unarchive','notice_unarchive'
));

alter table public.notices add column if not exists official_links jsonb not null default '[]'::jsonb;
alter table public.notices add constraint notices_official_links_check check (
  jsonb_typeof(official_links)='array' and jsonb_array_length(official_links)<=10 and octet_length(official_links::text)<=16384
);

-- Extend the bounded M7 settings JSON with a phone list and directions link.
alter table public.site_content drop constraint if exists site_content_content_check;
alter table public.site_content add constraint site_content_content_check check (
  jsonb_typeof(content)='object' and octet_length(content::text)<=16000 and
  content-array['association_name','about','mission','history','affiliation_wording','public_contact','phone_e164','whatsapp_e164','public_phone_numbers','directions_url','public_email','public_address','privacy_contact','social_links','brand_references','privacy_text','privacy_version']::text[]='{}'::jsonb
);

create or replace function private.site_content_payload_is_valid(p jsonb,p_strict boolean default false)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare content jsonb; allowed text[]:=array['association_name','mission','about','history','affiliation_wording','public_contact','phone_e164','whatsapp_e164','public_phone_numbers','directions_url','public_email','public_address','privacy_contact','privacy_text','privacy_version','social_links','brand_references']; key text; value jsonb; brand_id uuid;
begin
 if not private.revision_payload_is_valid('site_content',1,p) or jsonb_typeof(p->'content') is distinct from 'object' or octet_length((p->'content')::text)>14000 then return false; end if;
 content:=p->'content'; if exists(select 1 from pg_catalog.jsonb_object_keys(content) k where not(k=any(allowed))) then return false; end if;
 foreach key in array array['association_name','mission','about','history','affiliation_wording','public_contact','public_address','privacy_contact','privacy_text','privacy_version'] loop
  value:=content->key;
  if value is not null and value<>'null'::jsonb and (jsonb_typeof(value)<>'string' or length(content->>key)>case key when 'association_name' then 180 when 'mission' then 3000 when 'about' then 6000 when 'history' then 6000 when 'affiliation_wording' then 2000 when 'public_contact' then 240 when 'public_address' then 500 when 'privacy_contact' then 254 when 'privacy_text' then 12000 else 40 end) then return false; end if;
 end loop;
 foreach key in array array['phone_e164','whatsapp_e164'] loop value:=content->key; if value is not null and value<>'null'::jsonb and (jsonb_typeof(value)<>'string' or content->>key !~ '^\+[1-9][0-9]{7,14}$') then return false; end if; end loop;
 value:=content->'public_phone_numbers';
 if value is not null and value<>'null'::jsonb then
   if jsonb_typeof(value)<>'array' or jsonb_array_length(value)>5 or exists(select 1 from jsonb_array_elements(value) n where jsonb_typeof(n)<>'string' or n#>>'{}' !~ '^\+[1-9][0-9]{7,14}$') then return false; end if;
 end if;
 value:=content->'directions_url';
 if value is not null and value<>'null'::jsonb and (jsonb_typeof(value)<>'string' or length(content->>'directions_url')>2048 or not (content->>'directions_url' ~ '^https://(maps\.google\.com|maps\.app\.goo\.gl|www\.google\.com/maps|google\.com/maps|maps\.apple\.com|www\.openstreetmap\.org/(search|directions)|openstreetmap\.org/(search|directions))([/?#]|$)')) then return false; end if;
 value:=content->'public_email';
 if value is not null and value<>'null'::jsonb and (jsonb_typeof(value)<>'string' or (content->>'public_email') !~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') then return false; end if;
 value:=content->'social_links';
 if value is not null and value<>'null'::jsonb then
   if jsonb_typeof(value)<>'object' or value-array['website','facebook','instagram','youtube']::text[]<>'{}'::jsonb then return false; end if;
   for key in select jsonb_object_keys(value) loop
     if jsonb_typeof(value->key)<>'string' or length(value->>key)>2048 or value->>key !~ '^https://[^[:space:]]+$' or value->>key ~* '^https://(localhost|127\.|10\.|192\.168\.)' or value->>key ~* '^https://[^/]*@' then return false; end if;
     if key='facebook' and value->>key !~* '^https://([a-z0-9-]+\.)?facebook\.com/' then return false; end if;
     if key='instagram' and value->>key !~* '^https://([a-z0-9-]+\.)?instagram\.com/' then return false; end if;
   end loop;
 end if;
 value:=content->'brand_references';
 if value is not null and value<>'null'::jsonb then
  if jsonb_typeof(value)<>'object' or value-array['logo_asset_id']::text[]<>'{}'::jsonb then return false; end if;
  if value?'logo_asset_id' and value->>'logo_asset_id' is not null then
   if (value->>'logo_asset_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then return false; end if;
   brand_id:=(value->>'logo_asset_id')::uuid;
   if not exists(select 1 from public.media_assets m where m.id=brand_id and m.publication_state='published' and not m.is_archived) then return false; end if;
  end if;
 end if;
 if p_strict then
  if nullif(btrim(content->>'association_name'),'') is null or nullif(btrim(content->>'privacy_version'),'') is null then return false; end if;
  if nullif(btrim(content->>'public_contact'),'') is null and nullif(content->>'phone_e164','') is null and nullif(content->>'whatsapp_e164','') is null and nullif(content->>'public_email','') is null and coalesce(jsonb_array_length(content->'public_phone_numbers'),0)=0 then return false; end if;
 end if;
 return true;
exception when others then return false;
end; $$;
grant execute on function private.site_content_payload_is_valid(jsonb,boolean) to rdta_editorial_rpc_owner;

create or replace function private.revision_payload_is_valid(p_kind text, p_schema_version smallint, p_payload jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare allowed_keys text[];
begin
  if jsonb_typeof(p_payload)<>'object' or p_payload->>'kind' is distinct from p_kind or p_payload->>'schema_version' is distinct from p_schema_version::text then return false; end if;
  allowed_keys:=case p_kind
    when 'locality' then array['kind','schema_version','label','slug','enabled']
    when 'club' then array['kind','schema_version','name','slug','locality_id','address','phone_e164','whatsapp_e164','email_public','directions_url','description','joining_instructions','schedule','eligibility_text','coach_summary','cover_media_id','club_state','last_verified_on']
    when 'event' then array['kind','schema_version','title','slug','summary','body','event_type','date_mode','starts_at','ends_at','start_on','end_on','timezone','venue','address','directions_url','eligibility_text','public_contact','event_state','status_note','registration_enabled','registration_url','registration_instructions','registration_deadline_at','cover_media_id']
    when 'notice' then array['kind','schema_version','title','slug','category','body','issued_on','response_deadline_at','visibility_expires_at','official_links']
    when 'achievement' then array['kind','schema_version','title','slug','subject_type','approved_subject_name','event_name','date_precision','event_date','event_year','venue','category','result','description','media_id']
    when 'media_asset' then array['kind','schema_version','title','slug','caption','alt_text','is_decorative','category','image_date','available_variants']
    when 'site_content' then array['kind','schema_version','content'] else array[]::text[] end;
  return not exists(select 1 from pg_catalog.jsonb_object_keys(p_payload) as item(key) where not(item.key=any(allowed_keys))) and octet_length(p_payload::text)<=32768;
end; $$;

-- Bounded event and notice validators. Drafts may be incomplete; publication may not.
create function private.safe_activity_https_url(p_url text,p_max integer default 2048)
returns boolean language sql immutable security invoker set search_path = '' as $$
 select p_url is not null and length(p_url)<=p_max and p_url ~ '^https://[A-Za-z0-9.-]+(/[A-Za-z0-9._~:/?#\[\]@!$&''()*+,;=%-]*)?([?#][A-Za-z0-9._~:/?\[\]@!$&''()*+,;=%-]*)?$'
   and p_url !~ '^https://[^/?#]*@' and p_url !~* '^https://(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'
   and p_url !~* '\.local([/:?#]|$)' and p_url !~ '^https://([0-9]{1,3}\.){3}[0-9]{1,3}([/:?#]|$)'
$$;

create function private.activity_payload_is_valid(p_kind text, p_payload jsonb, p_strict boolean default false)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare p jsonb := p_payload; start_at timestamptz; end_at timestamptz; deadline timestamptz; start_day date; end_day date;
begin
  if p_kind not in ('event','notice') or not private.revision_payload_is_valid(p_kind,1,p) then return false; end if;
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
      and nullif(p->>'registration_url','') is null and nullif(p->>'registration_instructions','') is null and nullif(p->>'public_contact','') is null then return false; end if;
    if nullif(p->>'directions_url','') is not null and (not private.safe_activity_https_url(p->>'directions_url') or not (
      p->>'directions_url' ~ '^https://(maps\.google\.com|maps\.app\.goo\.gl|www\.google\.com/maps|google\.com/maps|maps\.apple\.com|www\.openstreetmap\.org/(search|directions)|openstreetmap\.org/(search|directions))([/?#]|$)')) then return false; end if;
    if nullif(p->>'registration_url','') is not null and not private.safe_activity_https_url(p->>'registration_url') then return false; end if;
    if length(coalesce(p->>'address',''))>500 or length(coalesce(p->>'eligibility_text',''))>1000 or length(coalesce(p->>'public_contact',''))>240 or length(coalesce(p->>'status_note',''))>1000 or length(coalesce(p->>'registration_instructions',''))>2000 then return false; end if;
    return true;
  end if;
  if jsonb_typeof(p->'title') is distinct from 'string' or length(btrim(p->>'title')) not between 1 and 180
    or coalesce(p->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p->>'slug')>100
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

grant execute on function private.activity_payload_is_valid(text,jsonb,boolean) to rdta_editorial_rpc_owner;
grant execute on function private.safe_activity_https_url(text,integer) to rdta_editorial_rpc_owner;
grant execute on function private.require_editor(), private.require_admin(), private.lock_club_entity(uuid) to rdta_editorial_rpc_owner;
grant select, insert, update on public.events, public.notices to rdta_editorial_rpc_owner;

create function private.enforce_activity_publication() returns trigger language plpgsql security invoker set search_path = '' as $$
declare record_id uuid; kind text := tg_table_name; candidate jsonb; fields_same boolean;
begin
  if current_user in ('postgres','supabase_admin') and current_setting('rdta.seed_mode',true)='on' then return new; end if;
  record_id := new.id;
  if tg_op='UPDATE' then
    if kind='events' then
      fields_same := row(new.title,new.slug,new.summary,new.body,new.event_type,new.date_mode,new.starts_at,new.ends_at,new.start_on,new.end_on,new.timezone,new.venue,new.address,new.directions_url,new.eligibility_text,new.public_contact,new.event_state,new.status_note,new.registration_enabled,new.registration_url,new.registration_instructions,new.registration_deadline_at,new.cover_media_id)
      is not distinct from row(old.title,old.slug,old.summary,old.body,old.event_type,old.date_mode,old.starts_at,old.ends_at,old.start_on,old.end_on,old.timezone,old.venue,old.address,old.directions_url,old.eligibility_text,old.public_contact,old.event_state,old.status_note,old.registration_enabled,old.registration_url,old.registration_instructions,old.registration_deadline_at,old.cover_media_id);
    else
      fields_same := row(new.title,new.slug,new.category,new.body,new.issued_on,new.response_deadline_at,new.visibility_expires_at,new.official_links)
      is not distinct from row(old.title,old.slug,old.category,old.body,old.issued_on,old.response_deadline_at,old.visibility_expires_at,old.official_links);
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
      'title',new.title,'slug',new.slug,'category',new.category,'body',new.body,'issued_on',new.issued_on,
      'response_deadline_at',new.response_deadline_at,'visibility_expires_at',new.visibility_expires_at,'official_links',new.official_links) then raise exception using errcode='23514',message='notice snapshot must match its submitted revision'; end if;
  end if;
  return new;
end; $$;
create trigger events_require_reviewed_publication before insert or update on public.events for each row execute function private.enforce_activity_publication();
create trigger notices_require_reviewed_publication before insert or update on public.notices for each row execute function private.enforce_activity_publication();
grant execute on function private.enforce_activity_publication() to rdta_editorial_rpc_owner;

create function private.activity_revision_immutable_guard() returns trigger language plpgsql set search_path = '' as $$
begin
 if tg_op='DELETE' then raise exception using errcode='55000',message='event and notice revision history is retained'; end if;
 if old.revision_state='published' then raise exception using errcode='55000',message='published revisions are immutable'; end if;
 if old.revision_state='submitted' and (new.payload is distinct from old.payload or new.base_public_version<>old.base_public_version or new.author_id is distinct from old.author_id) then
   raise exception using errcode='55000',message='submitted revisions are frozen until reopened'; end if;
 return new;
end; $$;
create trigger activity_revisions_immutable before update or delete on private.content_revisions for each row when(old.content_kind in ('event','notice')) execute function private.activity_revision_immutable_guard();

create function private.keep_activity_slug_stable() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if old.slug is distinct from new.slug and (old.published_at is not null or old.public_version>1) then raise exception using errcode='23514',message='published activity slugs are stable until redirects are supported'; end if;
 return new;
end; $$;
create trigger events_slug_stable before update of slug on public.events for each row execute function private.keep_activity_slug_stable();
create trigger notices_slug_stable before update of slug on public.notices for each row execute function private.keep_activity_slug_stable();

create function public.search_public_events(p_group text default 'upcoming',p_page integer default 1,p_page_size integer default 12)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare grp text:=case when p_group in ('upcoming','ongoing','past','cancelled','postponed') then p_group else 'upcoming' end;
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
      (grp='ongoing' and e.event_state='scheduled' and e.effective_start<=statement_timestamp() and (e.effective_end is null or e.effective_end>statement_timestamp())) or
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
      (grp='ongoing' and e.event_state='scheduled' and e.effective_start<=statement_timestamp() and (e.effective_end is null or e.effective_end>statement_timestamp())) or
      (grp='past' and e.event_state='scheduled' and e.effective_end is not null and e.effective_end<=statement_timestamp()) or
      (grp='past' and e.event_state='completed')
  ) select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.effective_start, page_rows.id),'[]'::jsonb) into rows from (
    select id,title,slug,summary,body,event_type,date_mode,starts_at,ends_at,start_on,end_on,timezone,venue,address,directions_url,eligibility_text,public_contact,
      event_state,status_note,registration_enabled,registration_url,registration_instructions,registration_deadline_at,cover_media_id,updated_at,effective_start,effective_end
    from selected order by case when grp='past' then -extract(epoch from effective_start) else extract(epoch from effective_start) end, id
    offset (pg-1)*sz limit sz
  ) page_rows;
  return jsonb_build_object('items',rows,'totalCount',total,'page',pg,'pageSize',sz,'group',grp,'asOf',statement_timestamp());
end; $$;

create function public.search_public_notices(p_view text default 'current',p_page integer default 1,p_page_size integer default 12)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare vw text:=case when p_view in ('current','archive') then p_view else 'current' end;
 pg integer:=greatest(1,least(coalesce(p_page,1),100000)); sz integer:=greatest(1,least(coalesce(p_page_size,12),24)); total bigint; rows jsonb;
begin
  select count(*) into total from public.notices n where n.publication_state='published' and
    ((vw='current' and not n.is_archived and (n.visibility_expires_at is null or n.visibility_expires_at>statement_timestamp())) or
     (vw='archive' and (n.is_archived or n.visibility_expires_at<=statement_timestamp())));
  select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.issued_on desc,page_rows.id),'[]'::jsonb) into rows from (
    select id,title,slug,category,body,issued_on,response_deadline_at,visibility_expires_at,is_archived,updated_at
    from public.notices n where n.publication_state='published' and
      ((vw='current' and not n.is_archived and (n.visibility_expires_at is null or n.visibility_expires_at>statement_timestamp())) or
       (vw='archive' and (n.is_archived or n.visibility_expires_at<=statement_timestamp())))
    order by n.issued_on desc,n.id offset (pg-1)*sz limit sz
  ) page_rows;
  return jsonb_build_object('items',rows,'totalCount',total,'page',pg,'pageSize',sz,'view',vw,'asOf',statement_timestamp());
end; $$;
create function public.public_activity_now() returns timestamptz language sql stable security invoker set search_path = '' as $$ select statement_timestamp() $$;
revoke all on function public.search_public_events(text,integer,integer),public.search_public_notices(text,integer,integer) from public,service_role;
grant execute on function public.search_public_events(text,integer,integer),public.search_public_notices(text,integer,integer) to anon,authenticated;
revoke all on function public.public_activity_now() from public,service_role;
grant execute on function public.public_activity_now() to anon,authenticated;

create function public.editor_list_activity_revisions(p_kind text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); result jsonb;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'entity_id',r.entity_id,'revision_number',r.revision_number,'revision_version',r.revision_version,
   'state',r.revision_state,'title',r.payload->>'title','slug',r.payload->>'slug','base_public_version',r.base_public_version,'current_public_version',e.current_public_version,
   'created_at',r.created_at,'updated_at',r.updated_at,'submitted_at',r.submitted_at,'rejection_reason',case when r.revision_state='rejected' then r.rejection_reason else null end)
   order by r.updated_at desc,r.id),'[]'::jsonb) into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id where r.content_kind=p_kind;
 return result;
end; $$;

create function public.editor_read_activity_revision(p_kind text,p_revision_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); result jsonb;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 select jsonb_build_object('id',r.id,'entity_id',r.entity_id,'payload',r.payload,'revision_number',r.revision_number,'revision_version',r.revision_version,
   'state',r.revision_state,'base_public_version',r.base_public_version,'current_public_version',e.current_public_version,'created_at',r.created_at,
   'updated_at',r.updated_at,'submitted_at',r.submitted_at,'rejection_reason',r.rejection_reason,
   'publication_state',case when p_kind='event' then (select x.publication_state from public.events x where x.id=r.entity_id) else (select x.publication_state from public.notices x where x.id=r.entity_id) end,
   'is_archived',case when p_kind='event' then (select x.is_archived from public.events x where x.id=r.entity_id) else (select x.is_archived from public.notices x where x.id=r.entity_id) end)
 into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id where r.id=p_revision_id and r.content_kind=p_kind;
 if result is null then raise exception using errcode='P0002',message='revision not found'; end if; return result;
end; $$;

create function public.editor_create_activity_draft(p_kind text,p_entity_id uuid,p_expected_public_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); v_entity_id uuid:=p_entity_id; base_version integer; rev_id uuid; rev private.content_revisions%rowtype; next_no integer;
begin
 if p_kind not in ('event','notice') or p_payload->>'kind' is distinct from p_kind or not private.activity_payload_is_valid(p_kind,p_payload,false) then raise exception using errcode='22023',message='invalid event or notice draft'; end if;
 if v_entity_id is null then
   if p_expected_public_version is not null then raise exception using errcode='22023',message='new content must not include a public version'; end if;
   insert into private.content_entities(content_kind,verification_state) values(p_kind,'pending') returning id into v_entity_id; base_version:=0;
 else
   perform private.lock_club_entity(v_entity_id);
   select current_public_version into base_version from private.content_entities e where e.id=v_entity_id and e.content_kind=p_kind for update;
   if not found or p_expected_public_version is distinct from base_version then raise exception using errcode='40001',message='public content changed; reload before editing'; end if;
 end if;
 select * into rev from private.content_revisions r where r.content_kind=p_kind and r.entity_id=v_entity_id and r.revision_state in ('draft','submitted') for update;
 if rev.id is not null then return jsonb_build_object('id',rev.id,'entity_id',rev.entity_id,'revision_version',rev.revision_version); end if;
 select coalesce(max(r.revision_number),0)+1 into next_no from private.content_revisions r where r.content_kind=p_kind and r.entity_id=v_entity_id;
 insert into private.content_revisions(entity_id,content_kind,schema_version,payload,base_public_version,revision_number,author_id)
 values(v_entity_id,p_kind,1,p_payload,base_version,next_no,caller) returning id into rev_id;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,v_entity_id,rev_id,'create',jsonb_build_array(p_kind||' draft'));
 return jsonb_build_object('id',rev_id,'entity_id',v_entity_id,'revision_version',1,'base_public_version',base_version);
end; $$;

create function public.editor_save_activity_draft(p_kind text,p_revision_id uuid,p_expected_version integer,p_payload jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); rev private.content_revisions%rowtype;
begin
 if p_kind not in ('event','notice') or p_expected_version is null or not private.activity_payload_is_valid(p_kind,p_payload,false) then raise exception using errcode='22023',message='invalid activity revision'; end if;
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found then raise exception using errcode='P0002',message='revision not found'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_state<>'draft' then raise exception using errcode='55000',message='only drafts can be saved'; end if;
 if rev.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload it before saving'; end if;
 update private.content_revisions set payload=p_payload,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=p_revision_id returning revision_version into p_expected_version;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,p_revision_id,'save',jsonb_build_array(p_kind||' draft'));
 return p_expected_version;
end; $$;

create function public.editor_submit_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); rev private.content_revisions%rowtype; desired_slug text;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'draft' then raise exception using errcode='55000',message='only an open draft can be submitted'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload it before submission'; end if;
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

create function public.editor_reopen_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); rev private.content_revisions%rowtype;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state not in ('submitted','rejected') then raise exception using errcode='55000',message='only submitted or rejected revisions can be reopened'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload it first'; end if;
 update private.content_revisions set revision_state='draft',submitted_at=null,decision_actor_id=null,decided_at=null,rejection_reason=null,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'reopen',jsonb_build_array(p_kind||' revision'));
 return p_expected_version;
end; $$;

create function public.admin_read_activity_review(p_kind text,p_revision_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); result jsonb;
begin
 if p_kind not in ('event','notice') then raise exception using errcode='22023',message='unsupported content kind'; end if;
 select jsonb_build_object('revision_id',r.id,'entity_id',r.entity_id,'revision_version',r.revision_version,'state',r.revision_state,
   'evidence',coalesce((select jsonb_agg(jsonb_build_object('kind',v.evidence_kind,'scope',v.evidence_scope,'summary',v.source_summary,'reference',v.evidence_reference,'status',v.permission_status,'approved_at',v.approved_at,'matches_current_revision',v.approved_payload_hash=private.club_payload_hash(r.payload)) order by v.created_at desc) from private.content_evidence v where v.revision_id=r.id),'[]'::jsonb))
 into result from private.content_revisions r where r.id=p_revision_id and r.content_kind=p_kind;
 if result is null then raise exception using errcode='P0002',message='revision not found'; end if; return result;
end; $$;

create function public.admin_record_activity_verification(p_kind text,p_revision_id uuid,p_expected_version integer,p_source_summary text,p_reference text,p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); rev private.content_revisions%rowtype;
begin
 if p_kind not in ('event','notice') or nullif(btrim(p_source_summary),'') is null or length(p_source_summary)>1000 or (p_reference is not null and length(p_reference)>1000) or p_status not in ('pending','approved','denied') then
  raise exception using errcode='22023',message='verification source or status is invalid'; end if;
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted activity revisions can be verified'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload before recording verification'; end if;
 insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,evidence_reference,approved_by,approved_at,approved_payload_hash,review_notes,reviewed_at)
 values(rev.entity_id,rev.id,'verification','activity_verification',btrim(p_source_summary),p_status,p_reference,case when p_status='approved' then caller else null end,case when p_status='approved' then pg_catalog.now() else null end,case when p_status='approved' then private.club_payload_hash(rev.payload) else null end,null,pg_catalog.now());
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'verify',jsonb_build_object('kind',p_kind,'status',p_status));
end; $$;

create function public.admin_reject_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer,p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); rev private.content_revisions%rowtype; reason text:=btrim(coalesce(p_reason,''));
begin
 if p_kind not in ('event','notice') or length(reason) not between 5 and 1000 then raise exception using errcode='22023',message='provide a short review reason'; end if;
 select * into rev from private.content_revisions where id=p_revision_id and content_kind=p_kind for update;
 if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted revisions can be rejected'; end if;
 perform private.lock_club_entity(rev.entity_id);
 if rev.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload it first'; end if;
 update private.content_revisions set revision_state='rejected',decision_actor_id=caller,decided_at=pg_catalog.now(),rejection_reason=reason,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'reject',jsonb_build_object('reason',reason)); return p_expected_version;
end; $$;

create function public.admin_publish_activity_revision(p_kind text,p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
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
   insert into public.notices(id,title,slug,category,body,issued_on,response_deadline_at,visibility_expires_at,official_links,publication_state,is_archived,public_version,published_at)
   values(ent.id,p->>'title',p->>'slug',p->>'category',p->>'body',(p->>'issued_on')::date,nullif(p->>'response_deadline_at','')::timestamptz,nullif(p->>'visibility_expires_at','')::timestamptz,coalesce(p->'official_links','[]'::jsonb),'published',false,next_version,pg_catalog.now())
   on conflict(id) do update set title=excluded.title,slug=excluded.slug,category=excluded.category,body=excluded.body,issued_on=excluded.issued_on,response_deadline_at=excluded.response_deadline_at,visibility_expires_at=excluded.visibility_expires_at,official_links=excluded.official_links,publication_state='published',is_archived=false,public_version=excluded.public_version,published_at=excluded.published_at;
 end if;
 update private.content_entities set current_public_version=next_version,verification_state='verified' where id=ent.id;
 update private.content_revisions set revision_state='published',decision_actor_id=caller,decided_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id;
 insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,approved_by,approved_at) values(ent.id,rev.id,'approval','activity_verification','Administrator publication decision','approved',caller,pg_catalog.now());
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,ent.id,rev.id,p_kind||'_publish',jsonb_build_array(p_kind||' snapshot'));
 return jsonb_build_object('entity_id',ent.id,'slug',published_slug,'public_version',next_version);
end; $$;

create function public.admin_set_activity_visibility(p_kind text,p_entity_id uuid,p_expected_public_version integer,p_operation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); ent private.content_entities%rowtype; slug_value text; v integer;
begin
 if p_kind not in ('event','notice') or p_operation not in ('unpublish','archive','unarchive') then raise exception using errcode='22023',message='invalid visibility operation'; end if;
 perform private.lock_club_entity(p_entity_id);
 select * into ent from private.content_entities where id=p_entity_id and content_kind=p_kind for update;
 if not found or ent.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='content changed; reload before updating visibility'; end if;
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

-- Required only for ownership transfer; revoked before this transaction commits.
grant create on schema public to rdta_editorial_rpc_owner;
alter function public.editor_list_activity_revisions(text) owner to rdta_editorial_rpc_owner;
alter function public.editor_read_activity_revision(text,uuid) owner to rdta_editorial_rpc_owner;
alter function public.editor_create_activity_draft(text,uuid,integer,jsonb) owner to rdta_editorial_rpc_owner;
alter function public.editor_save_activity_draft(text,uuid,integer,jsonb) owner to rdta_editorial_rpc_owner;
alter function public.editor_submit_activity_revision(text,uuid,integer) owner to rdta_editorial_rpc_owner;
alter function public.editor_reopen_activity_revision(text,uuid,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_read_activity_review(text,uuid) owner to rdta_editorial_rpc_owner;
alter function public.admin_record_activity_verification(text,uuid,integer,text,text,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_reject_activity_revision(text,uuid,integer,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_publish_activity_revision(text,uuid,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_set_activity_visibility(text,uuid,integer,text) owner to rdta_editorial_rpc_owner;
revoke all on function public.editor_list_activity_revisions(text),public.editor_read_activity_revision(text,uuid),public.editor_create_activity_draft(text,uuid,integer,jsonb),public.editor_save_activity_draft(text,uuid,integer,jsonb),public.editor_submit_activity_revision(text,uuid,integer),public.editor_reopen_activity_revision(text,uuid,integer),public.admin_read_activity_review(text,uuid),public.admin_record_activity_verification(text,uuid,integer,text,text,text),public.admin_reject_activity_revision(text,uuid,integer,text),public.admin_publish_activity_revision(text,uuid,integer,integer),public.admin_set_activity_visibility(text,uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.editor_list_activity_revisions(text),public.editor_read_activity_revision(text,uuid),public.editor_create_activity_draft(text,uuid,integer,jsonb),public.editor_save_activity_draft(text,uuid,integer,jsonb),public.editor_submit_activity_revision(text,uuid,integer),public.editor_reopen_activity_revision(text,uuid,integer) to authenticated;
grant execute on function public.admin_read_activity_review(text,uuid),public.admin_record_activity_verification(text,uuid,integer,text,text,text),public.admin_reject_activity_revision(text,uuid,integer,text),public.admin_publish_activity_revision(text,uuid,integer,integer),public.admin_set_activity_visibility(text,uuid,integer,text) to authenticated;
revoke create on schema public from rdta_editorial_rpc_owner;
commit;
