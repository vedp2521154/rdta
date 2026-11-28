begin;

create schema rdta_media_private;
revoke all on schema rdta_media_private from public, anon, authenticated, service_role;
grant usage on schema rdta_media_private to authenticated;

create table rdta_media_private.uploads (
  asset_id uuid primary key references private.content_entities(id) on delete restrict,
  uploader_id uuid not null references auth.users(id) on delete restrict,
  request_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 180),
  caption text check (caption is null or length(caption) <= 1000),
  alt_text text not null check (length(btrim(alt_text)) between 1 and 500),
  category text not null check (category in ('club', 'event', 'achievement', 'association', 'general')),
  source_note text not null check (length(btrim(source_note)) between 1 and 1000),
  original_path text not null unique check (original_path = asset_id::text || '/original'),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size between 1 and 6291456),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  unique (uploader_id, request_id)
);
alter table rdta_media_private.uploads enable row level security;
revoke all on rdta_media_private.uploads from public, anon, authenticated, service_role;
create index gallery_upload_uploader_created_idx on rdta_media_private.uploads (uploader_id, created_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rdta-media-originals', 'rdta-media-originals', false, 6291456, array['image/jpeg', 'image/png', 'image/webp']);

create function rdta_media_private.can_upload_original(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.request_assurance_level() = 'aal2' and exists (
    select 1
    from rdta_media_private.uploads u
    join private.staff_accounts s on s.auth_user_id = u.uploader_id
    where u.original_path = p_path
      and u.uploader_id = private.request_actor_id()
      and s.is_active and s.role in ('editor', 'admin')
      and u.expires_at > now()
  );
$$;
revoke all on function rdta_media_private.can_upload_original(text) from public, anon, authenticated, service_role;
grant execute on function rdta_media_private.can_upload_original(text) to authenticated;

-- The restrictive policies prevent broader Storage policies from exposing this bucket.
create policy gallery_originals_deny_anon on storage.objects
as restrictive for all to anon
using (bucket_id <> 'rdta-media-originals')
with check (bucket_id <> 'rdta-media-originals');

create policy gallery_originals_staff_boundary on storage.objects
as restrictive for all to authenticated
using (bucket_id <> 'rdta-media-originals')
with check (bucket_id <> 'rdta-media-originals' or (
  storage.allow_only_operation('object.upload') and rdta_media_private.can_upload_original(name)
));

create policy gallery_originals_registered_insert on storage.objects
for insert to authenticated
with check (bucket_id = 'rdta-media-originals' and storage.allow_only_operation('object.upload')
  and rdta_media_private.can_upload_original(name));

create function rdta_media_private.register_upload(
  p_request_id uuid, p_title text, p_caption text, p_alt_text text,
  p_category text, p_source_note text, p_mime_type text, p_byte_size integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := private.require_editor();
  existing rdta_media_private.uploads%rowtype;
  asset uuid;
begin
  if p_request_id is null then
    raise exception using errcode = '22023', message = 'upload request ID is required';
  end if;

  -- Serialize this staff member's reservations so parallel requests cannot skip the limit.
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 2851));
  select * into existing from rdta_media_private.uploads where uploader_id = caller and request_id = p_request_id;
  if found then
    if row(existing.title, existing.caption, existing.alt_text, existing.category, existing.source_note, existing.mime_type, existing.byte_size)
       is distinct from row(btrim(p_title), nullif(btrim(p_caption), ''), btrim(p_alt_text), p_category, btrim(p_source_note), p_mime_type, p_byte_size)
       or existing.expires_at <= now() then
      raise exception using errcode = '22023', message = 'upload request no longer matches its reservation';
    end if;
    return jsonb_build_object('assetId', existing.asset_id, 'path', existing.original_path);
  end if;

  if (select count(*) from rdta_media_private.uploads where uploader_id = caller and created_at > now() - interval '24 hours') >= 20 then
    raise exception using errcode = '54000', message = 'daily gallery upload limit reached';
  end if;
  if (select count(*) from rdta_media_private.uploads u where u.uploader_id = caller and (
    u.expires_at > now() or exists (
      select 1 from storage.objects o where o.bucket_id = 'rdta-media-originals' and o.name = u.original_path
    )
  )) >= 50 then
    raise exception using errcode = '54000', message = 'gallery storage limit reached';
  end if;

  insert into private.content_entities (content_kind) values ('media_asset') returning id into asset;
  insert into rdta_media_private.uploads (
    asset_id, uploader_id, request_id, title, caption, alt_text, category, source_note, original_path, mime_type, byte_size
  ) values (
    asset, caller, p_request_id, btrim(p_title), nullif(btrim(p_caption), ''), btrim(p_alt_text), p_category, btrim(p_source_note),
    asset::text || '/original', p_mime_type, p_byte_size
  );
  return jsonb_build_object('assetId', asset, 'path', asset::text || '/original');
end;
$$;

create function rdta_media_private.list_my_uploads()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  caller uuid := private.require_editor();
begin
  return coalesce((
    select jsonb_agg(row_to_json(item) order by item.created_at desc, item.asset_id)
    from (
      select u.asset_id, u.title, u.created_at,
        case when exists (
          select 1 from storage.objects o where o.bucket_id = 'rdta-media-originals' and o.name = u.original_path
        ) then 'uploaded' when u.expires_at <= now() then 'expired' else 'waiting' end as state
      from rdta_media_private.uploads u
      where u.uploader_id = caller
      order by u.created_at desc, u.asset_id
      limit 20
    ) item
  ), '[]'::jsonb);
end;
$$;

create function public.editor_register_gallery_upload(
  p_request_id uuid, p_title text, p_caption text, p_alt_text text,
  p_category text, p_source_note text, p_mime_type text, p_byte_size integer
) returns jsonb language sql security invoker set search_path = '' as $$
  select rdta_media_private.register_upload(p_request_id, p_title, p_caption, p_alt_text, p_category, p_source_note, p_mime_type, p_byte_size);
$$;

create function public.editor_list_my_gallery_uploads()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select rdta_media_private.list_my_uploads();
$$;

revoke all on function rdta_media_private.register_upload(uuid, text, text, text, text, text, text, integer), rdta_media_private.list_my_uploads(),
  public.editor_register_gallery_upload(uuid, text, text, text, text, text, text, integer), public.editor_list_my_gallery_uploads()
  from public, anon, authenticated, service_role;
grant execute on function rdta_media_private.register_upload(uuid, text, text, text, text, text, text, integer), rdta_media_private.list_my_uploads(),
  public.editor_register_gallery_upload(uuid, text, text, text, text, text, text, integer), public.editor_list_my_gallery_uploads()
  to authenticated;

commit;
