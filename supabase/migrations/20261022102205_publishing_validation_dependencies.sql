-- Preserve RPC ownership and grants; repair failures exposed by rollback-only tests.
begin;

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
  if p ? 'official_links' and (jsonb_typeof(p->'official_links')<>'array' or jsonb_array_length(p->'official_links')>10 or octet_length((p->'official_links')::text)>16384
    or exists(select 1 from jsonb_array_elements(p->'official_links') l where jsonb_typeof(l)<>'object' or l-array['label','url']::text[]<>'{}'::jsonb or jsonb_typeof(l->'label')<>'string'
      or length(btrim(l->>'label')) not between 1 and 120 or jsonb_typeof(l->'url')<>'string' or not private.safe_activity_https_url(l->>'url'))) then return false; end if;
  start_day := (p->>'issued_on')::date;
  if nullif(p->>'response_deadline_at','') is not null then deadline := (p->>'response_deadline_at')::timestamptz; end if;
  if nullif(p->>'visibility_expires_at','') is not null then deadline := (p->>'visibility_expires_at')::timestamptz; end if;
  return true;
exception when others then return false;
end; $$;

create or replace function public.admin_save_locality(p_id uuid,p_expected_updated_at timestamptz,p_label text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); normalized text := regexp_replace(btrim(coalesce(p_label,'')), '\s+', ' ', 'g'); v_locality_id uuid; current_row public.localities%rowtype; refs bigint; desired_slug text;
begin
  if length(normalized) not between 2 and 120 or normalized !~ '[[:alnum:]]' or p_enabled is null then raise exception using errcode='22023',message='locality label or enabled state is invalid'; end if;
  if p_id is null then
    v_locality_id:=gen_random_uuid();
    desired_slug:=trim(both '-' from regexp_replace(lower(normalized),'[^a-z0-9]+','-','g'));
    if desired_slug='' then desired_slug:='locality-'||left(replace(v_locality_id::text,'-',''),8); end if;
    insert into private.content_entities(id,content_kind,current_public_version) values(v_locality_id,'locality',0);
    insert into public.localities(id,label,slug,enabled) values(v_locality_id,normalized,desired_slug,p_enabled);
  else
    perform private.lock_club_entity(p_id);
    select * into current_row from public.localities where id=p_id for update;
    if not found then raise exception using errcode='P0002',message='locality not found'; end if;
    if p_expected_updated_at is null or current_row.updated_at<>p_expected_updated_at then raise exception using errcode='40001',message='locality changed; reload the list'; end if;
    select count(*) into refs from public.clubs c where c.locality_id=p_id;
    if refs>0 and not p_enabled then raise exception using errcode='23514',message='a locality used by clubs cannot be disabled'; end if;
    desired_slug:=current_row.slug;
    if refs=0 then
      desired_slug:=trim(both '-' from regexp_replace(lower(normalized),'[^a-z0-9]+','-','g'));
      if desired_slug='' then desired_slug:='locality-'||left(replace(p_id::text,'-',''),8); end if;
    end if;
    update public.localities set label=normalized,slug=desired_slug,enabled=p_enabled where id=p_id;
    v_locality_id:=p_id;
  end if;
  update private.content_entities set current_public_version=current_public_version+1 where id=v_locality_id;
  insert into private.audit_events(actor_id,entity_id,action,changed_fields) values(caller,v_locality_id,'locality_change',jsonb_build_object('label',normalized,'enabled',p_enabled));
  return jsonb_build_object('id',v_locality_id,'slug',desired_slug,'label',normalized,'enabled',p_enabled);
end; $$;

commit;
