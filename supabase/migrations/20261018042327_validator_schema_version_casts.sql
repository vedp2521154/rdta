-- The envelope validator accepts smallint. PostgreSQL does not implicitly narrow
-- integer literal arguments during function lookup. Explicitly cast version 1
-- instead of swallowing an undefined-function error as an invalid draft.
-- Retain all payload validation, publication requirements, owners and grants.
begin;

create or replace function private.club_payload_is_valid(p jsonb, p_strict boolean default false)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare locality_uuid uuid; media_uuid uuid; verification_date date;
begin
  if not private.revision_payload_is_valid('club', 1::smallint, p)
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

create or replace function private.site_content_payload_is_valid(p jsonb,p_strict boolean default false)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare content jsonb; allowed text[]:=array['association_name','mission','about','history','affiliation_wording','public_contact','phone_e164','whatsapp_e164','public_phone_numbers','directions_url','public_email','public_address','privacy_contact','privacy_text','privacy_version','social_links','brand_references']; key text; value jsonb; brand_id uuid;
begin
 if not private.revision_payload_is_valid('site_content', 1::smallint,p) or jsonb_typeof(p->'content') is distinct from 'object' or octet_length((p->'content')::text)>14000 then return false; end if;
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

create or replace function private.activity_payload_is_valid(p_kind text, p_payload jsonb, p_strict boolean default false)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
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

commit;
