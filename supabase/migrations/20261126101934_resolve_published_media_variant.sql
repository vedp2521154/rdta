begin;

-- A dedicated private bucket for processed WebP variants. Originals and
-- evidence must use separate paths and storage policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rdta-media', 'rdta-media', false, 6291456, array['image/webp']);

create policy rdta_media_derivatives_are_server_only on storage.objects
as restrictive for all to anon, authenticated
using (bucket_id <> 'rdta-media')
with check (bucket_id <> 'rdta-media');

grant usage on schema private to service_role;
grant select (asset_id, object_path, object_kind, mime_type, byte_size, width, height, processing_state)
  on private.media_objects to service_role;
grant select (id, public_version, available_variants, publication_state, is_archived)
  on public.media_assets to service_role;
grant select (id, public) on storage.buckets to service_role;

-- The processor must store immutable derivatives at
-- <asset UUID>/versions/<reviewed public version>/<variant>.webp.
create function public.resolve_published_media_variant(p_asset_id uuid, p_variant text)
returns table (object_path text, byte_size bigint)
language sql stable security invoker set search_path = '' as $$
  select variant.object_path, variant.byte_size
  from public.media_assets as asset
  join private.media_objects as variant
    on variant.asset_id = asset.id
   and variant.object_path = asset.id::text || '/versions/' || asset.public_version::text || '/' || p_variant || '.webp'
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

revoke all on function public.resolve_published_media_variant(uuid, text) from public, anon, authenticated;
grant execute on function public.resolve_published_media_variant(uuid, text) to service_role;

commit;
