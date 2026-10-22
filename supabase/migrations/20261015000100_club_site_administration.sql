-- Milestone 7: controlled club administration, localities and site settings.
begin;

alter table private.content_evidence
  add column if not exists evidence_scope text not null default 'general'
    check (evidence_scope in ('general','verification','contact_permission','location_permission','site_settings')),
  add column if not exists review_notes text check (review_notes is null or length(review_notes) <= 2000),
  add column if not exists reviewed_at timestamptz not null default clock_timestamp();

alter table private.audit_events drop constraint if exists audit_events_action_check;
alter table private.audit_events add constraint audit_events_action_check check (action in (
  'create','save','submit','publish','reject','reopen','verify','unpublish','archive','unarchive',
  'withdraw','staff_change','locality_change','settings_publish'
));

alter table public.site_content drop constraint if exists site_content_content_check;
alter table public.site_content add constraint site_content_content_check check (
  jsonb_typeof(content) = 'object' and octet_length(content::text) <= 16000 and
  content - array['association_name','about','mission','history','affiliation_wording','public_contact',
    'phone_e164','whatsapp_e164','public_email','public_address','privacy_contact','social_links',
    'brand_references','privacy_text','privacy_version']::text[] = '{}'::jsonb
);

grant select, insert, update on public.localities, public.site_content to rdta_editorial_rpc_owner;
grant select, insert, update on private.content_evidence to rdta_editorial_rpc_owner;
grant insert on private.audit_events to rdta_editorial_rpc_owner;
grant execute on function private.require_editor(), private.require_admin() to rdta_editorial_rpc_owner;
grant execute on function private.club_payload_hash(jsonb), private.club_payload_is_valid(jsonb,boolean) to rdta_editorial_rpc_owner;

create unique index if not exists content_entities_one_site_content
  on private.content_entities(content_kind) where content_kind = 'site_content';

create function private.site_content_payload_is_valid(p jsonb, p_strict boolean default false)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare content jsonb; allowed text[] := array[
  'association_name','mission','about','history','affiliation_wording','public_contact',
  'phone_e164','whatsapp_e164','public_email','public_address','privacy_contact',
  'privacy_text','privacy_version','social_links','brand_references'
]; key text; value jsonb; email_value text; phone_value text; brand_id uuid;
begin
  if not private.revision_payload_is_valid('site_content', 1, p)
    or jsonb_typeof(p->'content') is distinct from 'object'
    or octet_length((p->'content')::text) > 14000 then return false; end if;
  content := p->'content';
  if exists (select 1 from pg_catalog.jsonb_object_keys(content) k where not (k = any(allowed))) then return false; end if;
  foreach key in array array['association_name','mission','about','history','affiliation_wording','public_contact','public_address','privacy_contact','privacy_text','privacy_version'] loop
    value := content->key;
    if value is not null and value <> 'null'::jsonb and
      (jsonb_typeof(value) <> 'string' or length(content->>key) > case key
        when 'association_name' then 180 when 'mission' then 3000 when 'about' then 6000
        when 'history' then 6000 when 'affiliation_wording' then 2000 when 'public_contact' then 240
        when 'public_address' then 500 when 'privacy_contact' then 254 when 'privacy_text' then 12000 else 40 end)
      then return false; end if;
  end loop;
  foreach key in array array['phone_e164','whatsapp_e164'] loop
    value := content->key;
    if value is not null and value <> 'null'::jsonb and
      (jsonb_typeof(value) <> 'string' or (content->>key) !~ '^\+[1-9][0-9]{7,14}$') then return false; end if;
  end loop;
  value := content->'public_email';
  if value is not null and value <> 'null'::jsonb and
    (jsonb_typeof(value) <> 'string' or (content->>'public_email') !~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') then return false; end if;
  value := content->'social_links';
  if value is not null and value <> 'null'::jsonb then
    if jsonb_typeof(value) <> 'object' or value - array['website','facebook','instagram','youtube']::text[] <> '{}'::jsonb then return false; end if;
    for key in select jsonb_object_keys(value) loop
      if jsonb_typeof(value->key) <> 'string' or length(value->>key) > 2048 or (value->>key) !~ '^https://[^[:space:]]+$' then return false; end if;
      if value->>key ~* '^https://(localhost|127\.|10\.|192\.168\.)' or value->>key ~* '^https://[^/]*@' then return false; end if;
    end loop;
  end if;
  value := content->'brand_references';
  if value is not null and value <> 'null'::jsonb then
    if jsonb_typeof(value) <> 'object' or value - array['logo_asset_id']::text[] <> '{}'::jsonb then return false; end if;
    if value ? 'logo_asset_id' and value->>'logo_asset_id' is not null then
      if (value->>'logo_asset_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then return false; end if;
      begin brand_id := (value->>'logo_asset_id')::uuid; exception when others then return false; end;
      if not exists(select 1 from public.media_assets m where m.id=brand_id and m.publication_state='published' and m.is_archived=false) then return false; end if;
    end if;
  end if;
  if p_strict then
    if nullif(btrim(content->>'association_name'),'') is null then return false; end if;
    if nullif(btrim(content->>'privacy_version'),'') is null then return false; end if;
    if nullif(btrim(content->>'public_contact'),'') is null and nullif(content->>'phone_e164','') is null
      and nullif(content->>'whatsapp_e164','') is null and nullif(content->>'public_email','') is null then return false; end if;
  end if;
  return true;
end; $$;
grant execute on function private.site_content_payload_is_valid(jsonb,boolean) to rdta_editorial_rpc_owner;

create function public.editor_list_admin_clubs(p_query text default '', p_page integer default 1, p_page_size integer default 20)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); q text := left(btrim(coalesce(p_query,'')),100); pg integer := greatest(1,least(coalesce(p_page,1),100000)); sz integer := greatest(1,least(coalesce(p_page_size,20),50)); result jsonb; total bigint;
begin
  select count(*) into total from private.content_entities e
  left join public.clubs c on c.id=e.id
  left join lateral (select r.* from private.content_revisions r where r.entity_id=e.id and r.content_kind='club' and r.revision_state in ('draft','submitted','rejected') order by r.created_at desc limit 1) r on true
  left join public.localities l on l.id=coalesce(c.locality_id,case when r.payload->>'locality_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then (r.payload->>'locality_id')::uuid else null end)
  where e.content_kind='club' and (q='' or coalesce(c.name,r.payload->>'name','') ilike '%'||replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_')||'%' or coalesce(l.label,'') ilike '%'||replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_')||'%');
  select coalesce(jsonb_agg(item order by name, entity_id), '[]'::jsonb) into result from (
    select e.id::text entity_id, coalesce(c.name,r.payload->>'name','Untitled club') name,
      jsonb_build_object('entity_id',e.id,'name',coalesce(c.name,r.payload->>'name','Untitled club'),
        'locality',l.label,'slug',c.slug,'public_version',e.current_public_version,
        'publication_state',coalesce(c.publication_state,'unpublished'),'club_state',coalesce(c.club_state,r.payload->>'club_state'),
        'is_archived',coalesce(c.is_archived,false),'open_revision_id',r.id,'open_revision_state',r.revision_state,
        'last_verified_on',coalesce(c.last_verified_on::text,r.payload->>'last_verified_on'),
        'verification_overdue',coalesce(coalesce(c.last_verified_on::text,r.payload->>'last_verified_on')::date < ((pg_catalog.now() at time zone 'Asia/Kolkata')::date - 90), false),
        'updated_at',coalesce(r.updated_at,c.updated_at,e.updated_at)) item
    from private.content_entities e left join public.clubs c on c.id=e.id
    left join lateral (select rev.* from private.content_revisions rev where rev.entity_id=e.id and rev.content_kind='club' and rev.revision_state in ('draft','submitted','rejected') order by rev.created_at desc limit 1) r on true
    left join public.localities l on l.id=coalesce(c.locality_id,case when r.payload->>'locality_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then (r.payload->>'locality_id')::uuid else null end)
    where e.content_kind='club' and (q='' or coalesce(c.name,r.payload->>'name','') ilike '%'||replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_')||'%' or coalesce(l.label,'') ilike '%'||replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_')||'%')
    order by name,e.id offset (pg-1)*sz limit sz
  ) rows;
  return jsonb_build_object('items',result,'totalCount',total,'page',pg,'pageSize',sz);
end; $$;

create function public.admin_dashboard_summary()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); result jsonb;
begin
  select jsonb_build_object(
    'submitted_revisions',count(*) filter(where r.revision_state='submitted'),
    'verification_overdue',count(*) filter(where c.publication_state='published' and c.club_state='active' and c.is_archived=false and c.last_verified_on < ((pg_catalog.now() at time zone 'Asia/Kolkata')::date-90)),
    'unpublished_or_inactive',count(*) filter(where c.publication_state is distinct from 'published' or c.club_state='inactive' or c.is_archived=true)
  ) into result from private.content_entities e left join public.clubs c on c.id=e.id
    left join private.content_revisions r on r.entity_id=e.id and r.revision_state='submitted'
    where e.content_kind='club';
  return coalesce(result,'{"submitted_revisions":0,"verification_overdue":0,"unpublished_or_inactive":0}'::jsonb);
end; $$;

create function public.admin_list_localities(p_query text default '', p_page integer default 1, p_page_size integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); q text := left(btrim(coalesce(p_query,'')),100); pg integer := greatest(1,least(coalesce(p_page,1),100000)); sz integer := greatest(1,least(coalesce(p_page_size,30),50)); result jsonb; total bigint;
begin
  select count(*) into total from public.localities l where q='' or l.label ilike '%'||replace(replace(q,'%','\%'),'_','\_')||'%';
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'label',label,'slug',slug,'enabled',enabled,'updated_at',updated_at,'club_count',club_count) order by label,id),'[]'::jsonb)
   into result from (select l.id,l.label,l.slug,l.enabled,l.updated_at,(select count(*) from public.clubs c where c.locality_id=l.id) club_count
   from public.localities l where q='' or l.label ilike '%'||replace(replace(q,'%','\%'),'_','\_')||'%' order by l.label,l.id offset (pg-1)*sz limit sz) rows;
  return jsonb_build_object('items',result,'totalCount',total,'page',pg,'pageSize',sz);
end; $$;

create function public.admin_save_locality(p_id uuid,p_expected_updated_at timestamptz,p_label text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); normalized text := regexp_replace(btrim(coalesce(p_label,'')), '\s+', ' ', 'g'); locality_id uuid; current_row public.localities%rowtype; refs bigint; desired_slug text;
begin
  if length(normalized) not between 2 and 120 or normalized !~ '[[:alnum:]]' or p_enabled is null then raise exception using errcode='22023',message='locality label or enabled state is invalid'; end if;
  if p_id is null then
    locality_id:=gen_random_uuid();
    desired_slug:=trim(both '-' from regexp_replace(lower(normalized),'[^a-z0-9]+','-','g'));
    if desired_slug='' then desired_slug:='locality-'||left(replace(locality_id::text,'-',''),8); end if;
    insert into private.content_entities(id,content_kind,current_public_version) values(locality_id,'locality',0);
    insert into public.localities(id,label,slug,enabled) values(locality_id,normalized,desired_slug,p_enabled);
  else
    perform private.lock_club_entity(p_id);
    select * into current_row from public.localities where id=p_id for update;
    if not found then raise exception using errcode='P0002',message='locality not found'; end if;
    if p_expected_updated_at is null or current_row.updated_at<>p_expected_updated_at then raise exception using errcode='40001',message='locality changed; reload the list'; end if;
    select count(*) into refs from public.clubs where locality_id=p_id;
    if refs>0 and not p_enabled then raise exception using errcode='23514',message='a locality used by clubs cannot be disabled'; end if;
    desired_slug:=current_row.slug;
    if refs=0 then
      desired_slug:=trim(both '-' from regexp_replace(lower(normalized),'[^a-z0-9]+','-','g'));
      if desired_slug='' then desired_slug:='locality-'||left(replace(p_id::text,'-',''),8); end if;
    end if;
    update public.localities set label=normalized,slug=desired_slug,enabled=p_enabled where id=p_id;
    locality_id:=p_id;
  end if;
  update private.content_entities set current_public_version=current_public_version+1 where id=locality_id;
  insert into private.audit_events(actor_id,entity_id,action,changed_fields) values(caller,locality_id,'locality_change',jsonb_build_object('label',normalized,'enabled',p_enabled));
  return jsonb_build_object('id',locality_id,'slug',desired_slug,'label',normalized,'enabled',p_enabled);
end; $$;

create function public.admin_read_site_settings()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); entity private.content_entities%rowtype; rev private.content_revisions%rowtype; live jsonb;
begin
  select * into entity from private.content_entities where content_kind='site_content';
  if entity.id is null then return jsonb_build_object('entity_id',null,'public_version',0,'live_content',null,'revision',null); end if;
  select content into live from public.site_content where id=entity.id and publication_state='published' and is_archived=false;
  select * into rev from private.content_revisions where entity_id=entity.id and content_kind='site_content' and revision_state in ('draft','submitted') order by created_at desc limit 1;
  return jsonb_build_object('entity_id',entity.id,'public_version',entity.current_public_version,'live_content',live,
    'revision',case when rev.id is null then null else jsonb_build_object('id',rev.id,'revision_number',rev.revision_number,'revision_version',rev.revision_version,'base_public_version',rev.base_public_version,'state',rev.revision_state,'content',rev.payload->'content','updated_at',rev.updated_at) end);
end; $$;

create function public.admin_create_site_settings_draft()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); v_entity_id uuid; open_rev private.content_revisions%rowtype; v_payload jsonb; version integer; next_number integer; revision_id uuid;
begin
  select e.id,e.current_public_version into v_entity_id,version from private.content_entities e where e.content_kind='site_content' for update;
  if v_entity_id is null then
    v_entity_id:=gen_random_uuid(); version:=0;
    insert into private.content_entities(id,content_kind,current_public_version) values(v_entity_id,'site_content',0);
  end if;
  perform private.lock_club_entity(v_entity_id);
  select * into open_rev from private.content_revisions r where r.entity_id=v_entity_id and r.content_kind='site_content' and r.revision_state in ('draft','submitted') limit 1;
  if open_rev.id is not null then return jsonb_build_object('id',open_rev.id,'revision_version',open_rev.revision_version,'base_public_version',open_rev.base_public_version); end if;
  select content into v_payload from public.site_content s where s.id=v_entity_id and s.publication_state='published' and s.is_archived=false;
  if v_payload is null then v_payload:='{}'::jsonb; end if;
  v_payload:=jsonb_build_object('kind','site_content','schema_version',1,'content',v_payload);
  select coalesce(max(r.revision_number),0)+1 into next_number from private.content_revisions r where r.entity_id=v_entity_id;
  insert into private.content_revisions(entity_id,content_kind,schema_version,payload,base_public_version,revision_number,author_id)
    values(v_entity_id,'site_content',1,v_payload,version,next_number,caller) returning id into revision_id;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,v_entity_id,revision_id,'create','["site settings draft"]'::jsonb);
  return jsonb_build_object('id',revision_id,'revision_version',1,'base_public_version',version);
end; $$;

create function public.admin_save_site_settings_draft(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer,p_content jsonb)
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
  if rev.revision_version<>p_expected_version or rev.base_public_version<>p_expected_public_version or entity.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='site settings changed; reload before saving'; end if;
  update private.content_revisions set payload=v_payload,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'save','["site settings draft"]'::jsonb);
  return p_expected_version;
end; $$;

create function public.admin_submit_site_settings_draft(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype; entity private.content_entities%rowtype;
begin
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='site_content' for update;
  if not found then raise exception using errcode='P0002',message='settings revision not found'; end if;
  perform private.lock_club_entity(rev.entity_id);
  select * into entity from private.content_entities where id=rev.entity_id for update;
  if rev.revision_state<>'draft' then raise exception using errcode='55000',message='only a draft settings revision can be submitted'; end if;
  if rev.revision_version<>p_expected_version or rev.base_public_version<>p_expected_public_version or entity.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='site settings changed; reload before submitting'; end if;
  if not private.site_content_payload_is_valid(rev.payload,true) then raise exception using errcode='23514',message='association name, privacy version and public contact are required'; end if;
  update private.content_revisions set revision_state='submitted',submitted_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'submit','["site settings"]'::jsonb);
  return p_expected_version;
end; $$;

create function public.admin_reopen_site_settings_draft(p_revision_id uuid,p_expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype;
begin
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='site_content' for update;
  if not found or rev.revision_state not in ('submitted','rejected') then raise exception using errcode='55000',message='only submitted or rejected settings can be reopened'; end if;
  perform private.lock_club_entity(rev.entity_id);
  if rev.revision_version<>p_expected_version then raise exception using errcode='40001',message='settings changed; reload the current revision'; end if;
  update private.content_revisions set revision_state='draft',submitted_at=null,decision_actor_id=null,decided_at=null,rejection_reason=null,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=rev.id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'reopen','["site settings"]'::jsonb);
  return p_expected_version;
end; $$;

create function public.admin_publish_site_settings_revision(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype; entity private.content_entities%rowtype; content_value jsonb; new_version integer;
begin
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='site_content' for update;
  if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted settings can be published'; end if;
  perform private.lock_club_entity(rev.entity_id);
  select * into entity from private.content_entities where id=rev.entity_id for update;
  if rev.revision_version<>p_expected_version or rev.base_public_version<>p_expected_public_version or entity.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='settings changed; reload before publishing'; end if;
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

-- Administrator verification is now revision-bound to factual and permission checks.
create function public.admin_record_club_review(p_revision_id uuid,p_expected_version integer,p_fact_owner text,p_source_summary text,p_reference text,p_contact_permission text,p_location_permission text,p_notes text)
returns void language plpgsql security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); rev private.content_revisions%rowtype;
begin
  if nullif(btrim(p_fact_owner),'') is null or length(p_fact_owner)>160 or nullif(btrim(p_source_summary),'') is null or length(p_source_summary)>1000
    or (p_reference is not null and length(p_reference)>1000) or p_contact_permission not in ('approved','pending','denied')
    or p_location_permission not in ('approved','pending','denied') or (p_notes is not null and length(p_notes)>2000) then
    raise exception using errcode='22023',message='verification, owner or permission data is invalid'; end if;
  select * into rev from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if not found or rev.revision_state<>'submitted' then raise exception using errcode='55000',message='only a submitted club revision can be reviewed'; end if;
  perform private.lock_club_entity(rev.entity_id);
  if rev.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload current content'; end if;
  update private.content_entities set fact_owner=btrim(p_fact_owner),verification_state='verified' where id=rev.entity_id;
  insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,evidence_reference,approved_by,approved_at,approved_payload_hash,review_notes)
    values(rev.entity_id,rev.id,'verification','verification',btrim(p_source_summary),'approved',nullif(btrim(p_reference),''),caller,pg_catalog.now(),private.club_payload_hash(rev.payload),nullif(btrim(p_notes),''));
  insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,approved_by,approved_at,approved_payload_hash,review_notes)
    values(rev.entity_id,rev.id,'permission','contact_permission','Public club contact permission',p_contact_permission,caller,pg_catalog.now(),private.club_payload_hash(rev.payload),nullif(btrim(p_notes),'')),
      (rev.entity_id,rev.id,'permission','location_permission','Training location permission',p_location_permission,caller,pg_catalog.now(),private.club_payload_hash(rev.payload),nullif(btrim(p_notes),''));
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,rev.entity_id,rev.id,'verify','["facts","contact permission","location permission"]'::jsonb);
end; $$;

create or replace function public.admin_read_club_review(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_admin(); result jsonb;
begin
  select jsonb_build_object('revision_id',r.id,'entity_id',r.entity_id,'revision_version',r.revision_version,'state',r.revision_state,
    'fact_owner',e.fact_owner,'evidence',coalesce((select jsonb_agg(jsonb_build_object('kind',v.evidence_kind,'scope',v.evidence_scope,'summary',v.source_summary,'reference',v.evidence_reference,'status',v.permission_status,'notes',v.review_notes,'approved_at',v.approved_at,'matches_current_revision',v.approved_payload_hash=private.club_payload_hash(r.payload)) order by v.reviewed_at desc,v.id desc)
      from private.content_evidence v where v.revision_id=r.id), '[]'::jsonb))
  into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id where r.id=p_revision_id and r.content_kind='club';
  if result is null then raise exception using errcode='P0002',message='revision not found'; end if;
  return result;
end; $$;

-- Display only the minimal verification state to editors; fact owner remains admin-only.
create or replace function public.editor_read_club_revision(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_editor(); result jsonb;
begin
  select jsonb_build_object('id',r.id,'entity_id',r.entity_id,'payload',r.payload,'locality',(select l.label from public.localities l where l.id=case when r.payload->>'locality_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then (r.payload->>'locality_id')::uuid else null end),
    'revision_number',r.revision_number,'revision_version',r.revision_version,'state',r.revision_state,'base_public_version',r.base_public_version,'current_public_version',e.current_public_version,
    'created_at',r.created_at,'updated_at',r.updated_at,'submitted_at',r.submitted_at,'rejection_reason',r.rejection_reason,
    'approval_state',coalesce((select v.permission_status='approved' and v.approved_payload_hash=private.club_payload_hash(r.payload)
      from private.content_evidence v where v.revision_id=r.id and v.evidence_scope='verification' order by v.reviewed_at desc,v.id desc limit 1),false),
    'fact_owner_recorded',nullif(btrim(e.fact_owner),'') is not null)
  into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id where r.id=p_revision_id and r.content_kind='club';
  if result is null then raise exception using errcode='P0002',message='revision not found'; end if;
  return result;
end; $$;

-- Revise publication guard to require bound verification and location/contact approval.
create or replace function private.club_publication_requirements(p_revision_id uuid,p_payload jsonb,p_fact_owner text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select nullif(btrim(p_fact_owner),'') is not null
    and (select v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(p_payload)
      from private.content_evidence v where v.revision_id=p_revision_id and v.evidence_scope='verification' order by v.reviewed_at desc,v.id desc limit 1)
    and (select v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(p_payload)
      from private.content_evidence v where v.revision_id=p_revision_id and v.evidence_scope='contact_permission' order by v.reviewed_at desc,v.id desc limit 1)
    and (select v.permission_status='approved' and v.approved_by is not null and v.approved_payload_hash=private.club_payload_hash(p_payload)
      from private.content_evidence v where v.revision_id=p_revision_id and v.evidence_scope='location_permission' order by v.reviewed_at desc,v.id desc limit 1)
$$;
grant execute on function private.club_publication_requirements(uuid,jsonb,text) to rdta_editorial_rpc_owner;

create function private.enforce_reviewed_club_publication() returns trigger language plpgsql security invoker set search_path = '' as $$
declare candidate private.content_revisions%rowtype; payload jsonb; old_publication text := 'unpublished';
begin
  if current_user in ('postgres','supabase_admin') and current_setting('rdta.seed_mode',true)='on' then return new; end if;
  if new.publication_state <> 'published' then return new; end if;
  if tg_op='UPDATE' then
    old_publication:=old.publication_state;
    if old_publication='published'
      and row(new.name,new.slug,new.locality_id,new.address,new.phone_e164,new.whatsapp_e164,new.email_public,new.directions_url,new.description,new.joining_instructions,new.schedule,new.eligibility_text,new.coach_summary,new.cover_media_id,new.club_state,new.last_verified_on)
        is not distinct from row(old.name,old.slug,old.locality_id,old.address,old.phone_e164,old.whatsapp_e164,old.email_public,old.directions_url,old.description,old.joining_instructions,old.schedule,old.eligibility_text,old.coach_summary,old.cover_media_id,old.club_state,old.last_verified_on) then return new; end if;
  end if;
  payload:=jsonb_build_object('kind','club','schema_version',1,'name',new.name,'slug',new.slug,'locality_id',new.locality_id,
    'address',new.address,'phone_e164',new.phone_e164,'whatsapp_e164',new.whatsapp_e164,'email_public',new.email_public,
    'directions_url',new.directions_url,'description',new.description,'joining_instructions',new.joining_instructions,
    'schedule',new.schedule,'eligibility_text',new.eligibility_text,'coach_summary',new.coach_summary,'cover_media_id',new.cover_media_id,
    'club_state',new.club_state,'last_verified_on',new.last_verified_on);
  select r.* into candidate from private.content_revisions r where r.entity_id=new.id and r.content_kind='club'
    and r.revision_state='submitted' and r.payload=payload order by r.created_at desc limit 1;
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
  if not private.club_payload_is_valid(payload,true) or not private.club_publication_requirements(candidate.id,payload,(select e.fact_owner from private.content_entities e where e.id=new.id)) then
    raise exception using errcode='23514',message='verification, fact owner, contact permission and location permission are required for this revision';
  end if;
  return new;
end; $$;
create trigger clubs_require_reviewed_publication before insert or update on public.clubs for each row execute function private.enforce_reviewed_club_publication();
grant execute on function private.enforce_reviewed_club_publication() to rdta_editorial_rpc_owner;

-- Editors may submit factual drafts without seeing private owner identities. Administrators record the owner during review.
create or replace function public.editor_create_club_draft(p_entity_id uuid,p_payload jsonb,p_fact_owner text,p_expected_public_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); is_admin boolean; entity_uuid uuid; base_version integer; next_number integer; revision_uuid uuid; open_rev private.content_revisions%rowtype;
begin
  select s.role='admin' into is_admin from private.staff_accounts s where s.auth_user_id=caller and s.is_active;
  if p_fact_owner is not null and length(btrim(p_fact_owner))>160 then raise exception using errcode='22023',message='fact owner is invalid'; end if;
  if not is_admin and nullif(btrim(p_fact_owner),'') is not null then raise exception using errcode='42501',message='only an administrator may record the private fact owner'; end if;
  if not private.club_payload_is_valid(p_payload,false) then raise exception using errcode='22023',message='invalid club draft payload'; end if;
  if p_entity_id is null then
    if p_expected_public_version is not null then raise exception using errcode='22023',message='new club drafts do not have a public base version'; end if;
    insert into private.content_entities(content_kind,fact_owner,verification_state) values('club',nullif(btrim(p_fact_owner),''),'pending') returning id into entity_uuid;
    base_version:=0;
  else
    entity_uuid:=p_entity_id; perform private.lock_club_entity(entity_uuid);
    select current_public_version into base_version from private.content_entities where id=entity_uuid and content_kind='club' for update;
    if not found then raise exception using errcode='P0002',message='club not found'; end if;
    if p_expected_public_version is null or base_version<>p_expected_public_version then raise exception using errcode='40001',message='public club changed; reload it before creating a revision'; end if;
    if is_admin and nullif(btrim(p_fact_owner),'') is not null then update private.content_entities set fact_owner=btrim(p_fact_owner),verification_state='pending' where id=entity_uuid; end if;
  end if;
  select * into open_rev from private.content_revisions r where r.entity_id=entity_uuid and r.content_kind='club' and r.revision_state in ('draft','submitted') for update;
  if open_rev.id is not null then return jsonb_build_object('id',open_rev.id,'entity_id',entity_uuid,'revision_number',open_rev.revision_number,'revision_version',open_rev.revision_version); end if;
  select coalesce(max(r.revision_number),0)+1 into next_number from private.content_revisions r where r.entity_id=entity_uuid;
  insert into private.content_revisions(entity_id,content_kind,schema_version,payload,base_public_version,revision_number,author_id)
    values(entity_uuid,'club',1,p_payload,base_version,next_number,caller) returning id into revision_uuid;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,entity_uuid,revision_uuid,'create','["club draft"]'::jsonb);
  return jsonb_build_object('id',revision_uuid,'entity_id',entity_uuid,'revision_number',next_number,'revision_version',1);
end; $$;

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
  if is_admin and nullif(btrim(p_fact_owner),'') is not null then update private.content_entities set fact_owner=btrim(p_fact_owner),verification_state='pending' where id=revision.entity_id;
  else update private.content_entities set verification_state='pending' where id=revision.entity_id; end if;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'save','["club draft"]'::jsonb);
  return p_expected_version;
end; $$;

create or replace function public.editor_submit_club_revision(p_revision_id uuid,p_expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_editor(); revision private.content_revisions%rowtype; entity_uuid uuid;
begin
  if p_expected_version is null or p_expected_version<1 then raise exception using errcode='22023',message='expected revision version is required'; end if;
  select entity_id into entity_uuid from private.content_revisions where id=p_revision_id and content_kind='club';
  if not found then raise exception using errcode='P0002',message='revision not found'; end if;
  perform private.lock_club_entity(entity_uuid);
  select * into revision from private.content_revisions where id=p_revision_id and content_kind='club' for update;
  if revision.revision_state<>'draft' then raise exception using errcode='55000',message='only a draft can be submitted'; end if;
  if revision.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload the current content'; end if;
  if not private.club_payload_is_valid(revision.payload,true) then raise exception using errcode='23514',message='club is missing required public facts'; end if;
  if exists(select 1 from public.clubs c where lower(c.slug)=lower(revision.payload->>'slug') and c.id<>revision.entity_id)
    or exists(select 1 from private.content_revisions other where other.entity_id<>revision.entity_id and other.content_kind='club'
      and other.revision_state in ('draft','submitted') and lower(other.payload->>'slug')=lower(revision.payload->>'slug')) then
    raise exception using errcode='23505',message='club slug is already used by another public record or open revision';
  end if;
  update private.content_revisions set revision_state='submitted',submitted_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=p_revision_id returning revision_version into p_expected_version;
  insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,revision.entity_id,p_revision_id,'submit','["club revision"]'::jsonb);
  return p_expected_version;
end; $$;

create function public.editor_read_club_admin_list(p_query text default '',p_page integer default 1,p_page_size integer default 20)
returns jsonb language sql stable security definer set search_path = '' as $$ select public.editor_list_admin_clubs(p_query,p_page,p_page_size) $$;

create or replace function public.admin_set_club_visibility(p_entity_id uuid,p_expected_public_version integer,p_operation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare caller uuid:=private.require_admin(); entity private.content_entities%rowtype; slug_value text; new_version integer;
begin
  if p_operation not in ('unpublish','archive','unarchive') then raise exception using errcode='22023',message='invalid visibility operation'; end if;
  if p_expected_public_version is null or p_expected_public_version<1 then raise exception using errcode='22023',message='expected public version is required'; end if;
  perform private.lock_club_entity(p_entity_id);
  select * into entity from private.content_entities where id=p_entity_id and content_kind='club' for update;
  if not found then raise exception using errcode='P0002',message='club not found'; end if;
  if entity.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='club changed; reload current content'; end if;
  select slug into slug_value from public.clubs where id=p_entity_id for update;
  if not found then raise exception using errcode='55000',message='club has no public snapshot'; end if;
  if p_operation='unpublish' and (select publication_state from public.clubs where id=p_entity_id)<>'published' then raise exception using errcode='55000',message='club is not currently published'; end if;
  if p_operation='archive' and (select is_archived from public.clubs where id=p_entity_id) then raise exception using errcode='55000',message='club is already archived'; end if;
  if p_operation='unarchive' and not (select is_archived from public.clubs where id=p_entity_id) then raise exception using errcode='55000',message='club is not archived'; end if;
  new_version:=entity.current_public_version+1;
  if p_operation='unpublish' then update public.clubs set publication_state='unpublished',published_at=null,public_version=new_version where id=p_entity_id;
  elsif p_operation='archive' then update public.clubs set is_archived=true,public_version=new_version where id=p_entity_id;
  else update public.clubs set is_archived=false,public_version=new_version where id=p_entity_id; end if;
  update private.content_entities set current_public_version=new_version where id=p_entity_id;
  insert into private.audit_events(actor_id,entity_id,action,changed_fields) values(caller,p_entity_id,p_operation,jsonb_build_array('club visibility'));
  return jsonb_build_object('entity_id',p_entity_id,'slug',slug_value,'public_version',new_version,'operation',p_operation);
end; $$;

-- Stable public slugs after first publication; no redirects exist yet.
create function private.keep_published_club_slug_stable() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if old.slug is distinct from new.slug and (old.published_at is not null or old.public_version>1) then
    raise exception using errcode='23514',message='published club slugs are stable until a reviewed redirect workflow exists';
  end if;
  return new;
end; $$;
create trigger clubs_keep_slug_stable before update of slug on public.clubs for each row execute function private.keep_published_club_slug_stable();

-- All new operations share the isolated owner and have explicit session grants.
grant create on schema public to rdta_editorial_rpc_owner;
alter function public.editor_list_admin_clubs(text,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_dashboard_summary() owner to rdta_editorial_rpc_owner;
alter function public.admin_list_localities(text,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_save_locality(uuid,timestamptz,text,boolean) owner to rdta_editorial_rpc_owner;
alter function public.admin_read_site_settings() owner to rdta_editorial_rpc_owner;
alter function public.admin_create_site_settings_draft() owner to rdta_editorial_rpc_owner;
alter function public.admin_save_site_settings_draft(uuid,integer,integer,jsonb) owner to rdta_editorial_rpc_owner;
alter function public.admin_submit_site_settings_draft(uuid,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_reopen_site_settings_draft(uuid,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_publish_site_settings_revision(uuid,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_record_club_review(uuid,integer,text,text,text,text,text,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_read_club_review(uuid) owner to rdta_editorial_rpc_owner;
alter function public.editor_read_club_revision(uuid) owner to rdta_editorial_rpc_owner;
alter function public.editor_read_club_admin_list(text,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_set_club_visibility(uuid,integer,text) owner to rdta_editorial_rpc_owner;
alter function public.editor_create_club_draft(uuid,jsonb,text,integer) owner to rdta_editorial_rpc_owner;
alter function public.editor_save_club_draft(uuid,integer,jsonb,text) owner to rdta_editorial_rpc_owner;
alter function public.editor_submit_club_revision(uuid,integer) owner to rdta_editorial_rpc_owner;

revoke all on function public.editor_list_admin_clubs(text,integer,integer),public.admin_dashboard_summary(),public.admin_list_localities(text,integer,integer),
  public.admin_save_locality(uuid,timestamptz,text,boolean),public.admin_read_site_settings(),public.admin_create_site_settings_draft(),
  public.admin_save_site_settings_draft(uuid,integer,integer,jsonb),public.admin_submit_site_settings_draft(uuid,integer,integer),
  public.admin_reopen_site_settings_draft(uuid,integer),public.admin_publish_site_settings_revision(uuid,integer,integer),
  public.admin_record_club_review(uuid,integer,text,text,text,text,text,text),public.editor_read_club_admin_list(text,integer,integer)
from public,anon,authenticated,service_role;
revoke all on function public.admin_read_club_review(uuid),public.editor_read_club_revision(uuid),public.admin_set_club_visibility(uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.editor_list_admin_clubs(text,integer,integer),public.admin_dashboard_summary(),public.editor_read_club_admin_list(text,integer,integer) to authenticated;
grant execute on function public.admin_list_localities(text,integer,integer),public.admin_save_locality(uuid,timestamptz,text,boolean),
  public.admin_read_site_settings(),public.admin_create_site_settings_draft(),public.admin_save_site_settings_draft(uuid,integer,integer,jsonb),
  public.admin_submit_site_settings_draft(uuid,integer,integer),public.admin_reopen_site_settings_draft(uuid,integer),
  public.admin_publish_site_settings_revision(uuid,integer,integer),public.admin_record_club_review(uuid,integer,text,text,text,text,text,text),
  public.admin_read_club_review(uuid),public.editor_read_club_revision(uuid),public.admin_set_club_visibility(uuid,integer,text) to authenticated;

revoke create on schema public from rdta_editorial_rpc_owner;
commit;
