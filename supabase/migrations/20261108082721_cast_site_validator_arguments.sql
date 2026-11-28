create or replace function private.site_content_payload_is_valid(p jsonb,p_strict boolean default false)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare content jsonb; allowed text[]:=array['association_name','mission','about','history','affiliation_wording','public_contact','phone_e164','whatsapp_e164','public_phone_numbers','directions_url','public_email','public_address','privacy_contact','privacy_text','privacy_version','social_links','brand_references']; key text; value jsonb; brand_id uuid;
begin
 if not private.revision_payload_is_valid('site_content'::text,1::smallint,p) or jsonb_typeof(p->'content') is distinct from 'object' or octet_length((p->'content')::text)>14000 then return false; end if;
 content:=p->'content'; if exists(select 1 from pg_catalog.jsonb_object_keys(content) as item(key) where not(item.key=any(allowed))) then return false; end if;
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
     if value->key='null'::jsonb then continue; end if;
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
