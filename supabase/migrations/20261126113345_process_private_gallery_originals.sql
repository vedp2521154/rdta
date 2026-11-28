begin;

alter table rdta_media_private.uploads
  add column processing_state text not null default 'pending'
    check (processing_state in ('pending', 'processing', 'ready', 'failed', 'rejected')),
  add column processing_id uuid,
  add column processing_started_at timestamptz,
  add constraint gallery_processing_attempt_check check (
    (processing_state = 'pending' and processing_id is null and processing_started_at is null)
    or (processing_state <> 'pending' and processing_id is not null and processing_started_at is not null)
  );

create function rdta_media_private.claim_processing(p_asset_id uuid, p_uploader_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  upload rdta_media_private.uploads%rowtype;
  attempt uuid;
begin
  if not exists (select 1 from private.staff_accounts s where s.auth_user_id = p_uploader_id and s.is_active) then
    return null;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_uploader_id::text, 8021));
  select * into upload from rdta_media_private.uploads where asset_id = p_asset_id and uploader_id = p_uploader_id for update;
  if not found then return null; end if;
  if upload.processing_state = 'ready' then return jsonb_build_object('state', 'ready'); end if;
  if upload.processing_state = 'rejected' then return jsonb_build_object('state', 'rejected'); end if;
  if exists (select 1 from rdta_media_private.uploads u where u.uploader_id = p_uploader_id
    and u.processing_state = 'processing' and u.processing_started_at > now() - interval '2 minutes') then
    return jsonb_build_object('state', 'busy');
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'rdta-media-originals' and o.name = upload.original_path) then
    return null;
  end if;

  attempt := gen_random_uuid();
  update rdta_media_private.uploads set processing_state = 'processing', processing_id = attempt, processing_started_at = now()
    where asset_id = p_asset_id;
  return jsonb_build_object('state', 'claimed', 'processingId', attempt, 'originalPath', upload.original_path,
    'mimeType', upload.mime_type, 'byteSize', upload.byte_size);
end;
$$;

create function rdta_media_private.finish_processing(
  p_asset_id uuid, p_processing_id uuid, p_original_sha256 text, p_width integer, p_height integer, p_variants jsonb
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  upload rdta_media_private.uploads%rowtype;
  variant text;
  item jsonb;
  object_name text;
  maximum_dimension integer;
begin
  select * into upload from rdta_media_private.uploads where asset_id = p_asset_id for update;
  if not found or upload.processing_id is distinct from p_processing_id or upload.processing_state <> 'processing' then
    return false;
  end if;
  if jsonb_typeof(p_variants) is distinct from 'object' or p_variants - array['small','medium','large']::text[] <> '{}'::jsonb then
    raise exception using errcode = '22023', message = 'unexpected processed variants';
  end if;

  insert into private.media_objects (asset_id, object_path, object_kind, content_sha256, mime_type, byte_size, width, height, processing_state)
  values (p_asset_id, upload.original_path, 'original', p_original_sha256, upload.mime_type, upload.byte_size, p_width, p_height, 'ready');

  foreach variant in array array['small','medium','large'] loop
    item := p_variants -> variant;
    maximum_dimension := case variant when 'small' then 480 when 'medium' then 960 else 1600 end;
    if jsonb_typeof(item) is distinct from 'object'
      or coalesce((item->>'width')::integer, 0) not between 1 and maximum_dimension
      or coalesce((item->>'height')::integer, 0) not between 1 and maximum_dimension
      or coalesce((item->>'size')::integer, 0) not between 1 and 6291456 then
      raise exception using errcode = '22023', message = 'processed variant dimensions or bytes are invalid';
    end if;
    object_name := p_asset_id::text || '/processed/' || p_processing_id::text || '/' || variant || '.webp';
    if not exists (select 1 from storage.objects o where o.bucket_id = 'rdta-media' and o.name = object_name) then
      raise exception using errcode = '22023', message = 'processed variant is missing from storage';
    end if;
    insert into private.media_objects (asset_id, object_path, object_kind, content_sha256, mime_type, byte_size, width, height, processing_state)
    values (p_asset_id, object_name, 'derivative', item->>'sha256', 'image/webp', (item->>'size')::integer,
      (item->>'width')::integer, (item->>'height')::integer, 'ready');
  end loop;

  update rdta_media_private.uploads set processing_state = 'ready' where asset_id = p_asset_id;
  return true;
end;
$$;

create function rdta_media_private.fail_processing(p_asset_id uuid, p_processing_id uuid, p_rejected boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update rdta_media_private.uploads set processing_state = case when p_rejected then 'rejected' else 'failed' end
    where asset_id = p_asset_id and processing_id = p_processing_id and processing_state = 'processing';
  return found;
end;
$$;

create function rdta_media_private.preview_path(p_asset_id uuid, p_viewer_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select variant.object_path
  from rdta_media_private.uploads u
  join private.staff_accounts s on s.auth_user_id = p_viewer_id and s.is_active
  join private.media_objects variant on variant.asset_id = u.asset_id
    and variant.object_path = u.asset_id::text || '/processed/' || u.processing_id::text || '/medium.webp'
  where u.asset_id = p_asset_id and u.processing_state = 'ready'
    and (u.uploader_id = p_viewer_id or s.role = 'admin')
    and variant.object_kind = 'derivative' and variant.processing_state = 'ready' and variant.mime_type = 'image/webp';
$$;

create or replace function rdta_media_private.list_my_uploads()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare caller uuid := private.require_editor();
begin
  return coalesce((
    select jsonb_agg(row_to_json(item) order by item.created_at desc, item.asset_id)
    from (
      select u.asset_id, u.title, u.created_at,
        case
          when u.processing_state = 'processing' and u.processing_started_at <= now() - interval '2 minutes' then 'failed'
          when u.processing_state <> 'pending' then u.processing_state
          when exists (select 1 from storage.objects o where o.bucket_id = 'rdta-media-originals' and o.name = u.original_path) then 'uploaded'
          when u.expires_at <= now() then 'expired'
          else 'waiting'
        end as state
      from rdta_media_private.uploads u where u.uploader_id = caller
      order by u.created_at desc, u.asset_id limit 20
    ) item
  ), '[]'::jsonb);
end;
$$;

create function public.claim_gallery_processing(p_asset_id uuid, p_uploader_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$
  select rdta_media_private.claim_processing(p_asset_id, p_uploader_id);
$$;

create function public.finish_gallery_processing(p_asset_id uuid, p_processing_id uuid, p_original_sha256 text, p_width integer, p_height integer, p_variants jsonb)
returns boolean language sql security invoker set search_path = '' as $$
  select rdta_media_private.finish_processing(p_asset_id, p_processing_id, p_original_sha256, p_width, p_height, p_variants);
$$;

create function public.fail_gallery_processing(p_asset_id uuid, p_processing_id uuid, p_rejected boolean)
returns boolean language sql security invoker set search_path = '' as $$
  select rdta_media_private.fail_processing(p_asset_id, p_processing_id, p_rejected);
$$;

create function public.read_gallery_preview_path(p_asset_id uuid, p_viewer_id uuid)
returns text language sql stable security invoker set search_path = '' as $$
  select rdta_media_private.preview_path(p_asset_id, p_viewer_id);
$$;

grant usage on schema rdta_media_private to service_role;
revoke all on function rdta_media_private.claim_processing(uuid, uuid),
  rdta_media_private.finish_processing(uuid, uuid, text, integer, integer, jsonb),
  rdta_media_private.fail_processing(uuid, uuid, boolean), rdta_media_private.preview_path(uuid, uuid),
  public.claim_gallery_processing(uuid, uuid), public.finish_gallery_processing(uuid, uuid, text, integer, integer, jsonb),
  public.fail_gallery_processing(uuid, uuid, boolean), public.read_gallery_preview_path(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function rdta_media_private.claim_processing(uuid, uuid),
  rdta_media_private.finish_processing(uuid, uuid, text, integer, integer, jsonb),
  rdta_media_private.fail_processing(uuid, uuid, boolean), rdta_media_private.preview_path(uuid, uuid),
  public.claim_gallery_processing(uuid, uuid), public.finish_gallery_processing(uuid, uuid, text, integer, integer, jsonb),
  public.fail_gallery_processing(uuid, uuid, boolean), public.read_gallery_preview_path(uuid, uuid)
  to service_role;

commit;
