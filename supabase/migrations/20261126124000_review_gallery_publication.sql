begin;

-- Each publication binds the approved metadata version to the exact processed files.
create table rdta_media_private.publication_bindings (
  asset_id uuid not null references rdta_media_private.uploads(asset_id) on delete restrict,
  public_version integer not null check (public_version > 0),
  processing_id uuid not null,
  variant_hashes jsonb not null,
  primary key (asset_id, public_version)
);
alter table rdta_media_private.publication_bindings enable row level security;
revoke all on rdta_media_private.publication_bindings from public, anon, authenticated, service_role;

create function rdta_media_private.list_for_review(p_status text, p_page integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_status is null or p_status not in ('ready', 'published') or p_page is null or p_page not between 1 and 10000 then
    raise exception using errcode = '22023', message = 'invalid gallery review filters';
  end if;
  return coalesce((
    select jsonb_agg(row_to_json(item) order by item.created_at desc, item.asset_id)
    from (
      select u.asset_id, u.title, u.caption, u.alt_text, u.category, u.source_note,
        u.processing_id, u.created_at, m.public_version
      from rdta_media_private.uploads u
      left join public.media_assets m on m.id = u.asset_id
      where u.processing_state = 'ready' and (
        (p_status = 'ready' and m.id is null)
        or (p_status = 'published' and m.publication_state = 'published' and not m.is_archived)
      )
      order by u.created_at desc, u.asset_id
      limit 26 offset (p_page - 1) * 25
    ) item
  ), '[]'::jsonb);
end;
$$;

create function rdta_media_private.approve_media(p_asset_id uuid, p_processing_id uuid, p_permission_note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := private.require_admin();
  upload rdta_media_private.uploads%rowtype;
  variant_hashes jsonb;
  revision uuid;
  asset_slug text := 'photo-' || p_asset_id::text;
  variants text[] := array['small', 'medium', 'large'];
begin
  if coalesce(length(btrim(p_permission_note)), 0) not between 1 and 1000 then
    raise exception using errcode = '22023', message = 'record publication permission before approval';
  end if;
  select * into upload from rdta_media_private.uploads where asset_id = p_asset_id for update;
  if not found or upload.processing_state <> 'ready' or upload.processing_id is distinct from p_processing_id
    or exists (select 1 from public.media_assets where id = p_asset_id) then
    return false;
  end if;

  select jsonb_object_agg(v.name, o.content_sha256) into variant_hashes
  from unnest(variants) v(name)
  join private.media_objects o on o.asset_id = p_asset_id
    and o.object_path = p_asset_id::text || '/processed/' || p_processing_id::text || '/' || v.name || '.webp'
  join storage.objects s on s.bucket_id = 'rdta-media' and s.name = o.object_path
  where o.object_kind = 'derivative' and o.processing_state = 'ready' and o.mime_type = 'image/webp';
  if variant_hashes is null or not (variant_hashes ?& variants) then return false; end if;

  insert into private.content_revisions (
    entity_id, content_kind, payload, base_public_version, revision_number, revision_state,
    author_id, decision_actor_id, submitted_at, decided_at
  ) values (
    p_asset_id, 'media_asset', jsonb_build_object('kind', 'media_asset', 'schema_version', 1,
      'slug', asset_slug, 'title', upload.title, 'caption', upload.caption, 'alt_text', upload.alt_text,
      'is_decorative', false, 'category', upload.category, 'image_date', null, 'available_variants', variants),
    0, 1, 'published', upload.uploader_id, caller, now(), now()
  ) returning id into revision;
  insert into private.content_evidence (entity_id, revision_id, evidence_kind, source_summary, permission_status, approved_by, approved_at)
    values (p_asset_id, revision, 'source', upload.source_note, null, null, null),
      (p_asset_id, revision, 'permission', btrim(p_permission_note), 'approved', caller, now());
  insert into rdta_media_private.publication_bindings values (p_asset_id, 1, p_processing_id, variant_hashes);
  insert into public.media_assets (id, slug, title, caption, alt_text, category, available_variants, publication_state, public_version, published_at)
    values (p_asset_id, asset_slug, upload.title, upload.caption, upload.alt_text, upload.category, variants, 'published', 1, now());
  update private.content_entities set current_public_version = 1, verification_state = 'verified', updated_at = now() where id = p_asset_id;
  insert into private.audit_events (actor_id, entity_id, revision_id, action, changed_fields)
    values (caller, p_asset_id, revision, 'publish', jsonb_build_object('public_version', 1, 'processing_id', p_processing_id));
  return true;
end;
$$;

create function rdta_media_private.withdraw_media(p_asset_id uuid, p_public_version integer, p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := private.require_admin();
  revision uuid;
  dependencies jsonb;
begin
  if coalesce(length(btrim(p_reason)), 0) not between 1 and 1000 then
    raise exception using errcode = '22023', message = 'record a withdrawal reason';
  end if;
  update public.media_assets m set publication_state = 'unpublished', is_archived = true, published_at = null
    where m.id = p_asset_id and m.public_version = p_public_version and m.publication_state = 'published' and not m.is_archived
      and exists (select 1 from rdta_media_private.publication_bindings b where b.asset_id = m.id and b.public_version = m.public_version);
  if not found then return false; end if;

  select id into revision from private.content_revisions
    where entity_id = p_asset_id and revision_number = p_public_version and revision_state = 'published';
  select jsonb_build_object(
    'clubs', (select count(*) from public.clubs where cover_media_id = p_asset_id),
    'events', (select count(*) from public.events where cover_media_id = p_asset_id),
    'achievements', (select count(*) from public.achievements where media_id = p_asset_id),
    'site_settings', (select count(*) from public.site_content where content #>> '{brand_references,logo_asset_id}' = p_asset_id::text)
  ) into dependencies;
  insert into private.content_evidence (entity_id, revision_id, evidence_kind, source_summary, permission_status, approved_by, approved_at)
    values (p_asset_id, revision, 'permission', btrim(p_reason), 'withdrawn', caller, now());
  insert into private.audit_events (actor_id, entity_id, revision_id, action, changed_fields)
    values (caller, p_asset_id, revision, 'withdraw', jsonb_build_object('public_version', p_public_version, 'dependent_records', dependencies));
  return true;
end;
$$;

create function public.admin_list_gallery_review(p_status text, p_page integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select rdta_media_private.list_for_review(p_status, p_page);
$$;
create function public.admin_approve_gallery_media(p_asset_id uuid, p_processing_id uuid, p_permission_note text)
returns boolean language sql security invoker set search_path = '' as $$
  select rdta_media_private.approve_media(p_asset_id, p_processing_id, p_permission_note);
$$;
create function public.admin_withdraw_gallery_media(p_asset_id uuid, p_public_version integer, p_reason text)
returns boolean language sql security invoker set search_path = '' as $$
  select rdta_media_private.withdraw_media(p_asset_id, p_public_version, p_reason);
$$;

revoke all on function rdta_media_private.list_for_review(text, integer), rdta_media_private.approve_media(uuid, uuid, text),
  rdta_media_private.withdraw_media(uuid, integer, text), public.admin_list_gallery_review(text, integer),
  public.admin_approve_gallery_media(uuid, uuid, text), public.admin_withdraw_gallery_media(uuid, integer, text)
  from public, anon, authenticated, service_role;
grant execute on function rdta_media_private.list_for_review(text, integer), rdta_media_private.approve_media(uuid, uuid, text),
  rdta_media_private.withdraw_media(uuid, integer, text), public.admin_list_gallery_review(text, integer),
  public.admin_approve_gallery_media(uuid, uuid, text), public.admin_withdraw_gallery_media(uuid, integer, text)
  to authenticated;

create or replace function public.resolve_published_media_variant(p_asset_id uuid, p_variant text)
returns table (object_path text, byte_size bigint)
language sql stable security definer set search_path = '' as $$
  select variant.object_path, variant.byte_size
  from public.media_assets as asset
  left join rdta_media_private.publication_bindings binding
    on binding.asset_id = asset.id and binding.public_version = asset.public_version
  join private.media_objects as variant on variant.asset_id = asset.id
    and variant.object_path = case when binding.asset_id is null
      then asset.id::text || '/versions/' || asset.public_version::text || '/' || p_variant || '.webp'
      else asset.id::text || '/processed/' || binding.processing_id::text || '/' || p_variant || '.webp' end
    and (binding.asset_id is null or variant.content_sha256 = (binding.variant_hashes ->> p_variant))
  where asset.id = p_asset_id
    and p_variant in ('small', 'medium', 'large')
    and p_variant = any(asset.available_variants)
    and asset.publication_state = 'published'
    and not asset.is_archived
    and variant.object_kind = 'derivative'
    and variant.processing_state = 'ready'
    and variant.mime_type = 'image/webp'
    and variant.byte_size between 1 and 6291456
    and variant.width is not null and variant.height is not null
    and exists (select 1 from storage.buckets where id = 'rdta-media' and not public);
$$;
revoke all on function public.resolve_published_media_variant(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.resolve_published_media_variant(uuid, text) to service_role;

commit;
