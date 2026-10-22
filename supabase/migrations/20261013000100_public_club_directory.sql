-- Safe, bounded public search for approved club snapshots. The function runs
-- with the caller's grants/RLS and returns only fields used by public cards.
create function public.search_public_clubs(
  p_query text default null,
  p_locality_slug text default null,
  p_page integer default 1,
  p_page_size integer default 24
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with params as materialized (
    select
      nullif(left(btrim(coalesce(p_query, '')), 100), '') as query_text,
      nullif(btrim(coalesce(p_locality_slug, '')), '') as locality_slug,
      greatest(1, least(coalesce(p_page, 1), 100000)) as page_number,
      greatest(1, least(coalesce(p_page_size, 24), 24)) as page_size,
      '%' || replace(
        replace(
          replace(lower(left(btrim(coalesce(p_query, '')), 100)), E'\\', E'\\\\'),
          '%', E'\\%'
        ),
        '_', E'\\_'
      ) || '%' as search_pattern
  ),
  filtered as materialized (
    select
      c.id,
      c.slug,
      c.name,
      l.label as locality,
      c.address,
      c.description
    from public.clubs as c
    join public.localities as l on l.id = c.locality_id and l.enabled
    cross join params as p
    where c.publication_state = 'published'
      and c.is_archived = false
      and c.club_state = 'active'
      and (p.locality_slug is null or l.slug = p.locality_slug)
      and (
        p.query_text is null
        or lower(c.name) like p.search_pattern escape E'\\'
        or lower(l.label) like p.search_pattern escape E'\\'
      )
  ),
  ordered as materialized (
    select * from filtered
    order by lower(locality) collate "C", lower(name) collate "C", id
  ),
  page_rows as (
    select o.*
    from ordered as o
    order by lower(o.locality) collate "C", lower(o.name) collate "C", o.id
    offset (select (page_number - 1)::bigint * page_size from params)
    limit (select page_size from params)
  ),
  counts as (
    select count(*)::integer as total_count from filtered
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', slug,
        'name', name,
        'locality', locality,
        'address', address,
        'description', description
      ) order by lower(locality) collate "C", lower(name) collate "C", id)
      from page_rows
    ), '[]'::jsonb),
    'totalCount', counts.total_count,
    'page', params.page_number,
    'pageSize', params.page_size,
    'pageCount', case when counts.total_count = 0 then 0
      else ceil(counts.total_count::numeric / params.page_size)::integer end
  )
  from counts cross join params;
$$;

revoke execute on function public.search_public_clubs(text, text, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.search_public_clubs(text, text, integer, integer)
  to anon, authenticated;
