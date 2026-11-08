-- Stable, bounded public achievement search returns only approved snapshot fields.
begin;
create function public.search_public_achievements(p_category text default null,p_page integer default 1,p_page_size integer default 12)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare page_value integer:=greatest(1,least(coalesce(p_page,1),10000)); size_value integer:=greatest(1,least(coalesce(p_page_size,12),24)); total_value bigint; items jsonb; category_values jsonb;
begin
 with visible as (
  select a.id,a.title,a.slug,a.subject_type,a.approved_subject_name,a.event_name,a.date_precision,a.event_date,a.event_year,a.venue,a.category,a.result,a.description,a.media_id,a.is_archived,a.publication_state,a.public_version,a.updated_at
  from public.achievements a where a.publication_state='published' and not a.is_archived and (nullif(btrim(p_category),'') is null or a.category=btrim(p_category))
 ) select count(*) into total_value from visible;
 with visible as (
  select a.id,a.title,a.slug,a.subject_type,a.approved_subject_name,a.event_name,a.date_precision,a.event_date,a.event_year,a.venue,a.category,a.result,a.description,a.media_id,a.is_archived,a.publication_state,a.public_version,a.updated_at
  from public.achievements a where a.publication_state='published' and not a.is_archived and (nullif(btrim(p_category),'') is null or a.category=btrim(p_category))
 ), page_rows as (
  select * from visible order by coalesce(event_year::integer,extract(year from event_date)::integer) desc,event_date desc nulls last,id limit size_value offset (page_value-1)*size_value
 ) select coalesce(jsonb_agg(to_jsonb(page_rows) order by coalesce(event_year::integer,extract(year from event_date)::integer) desc,event_date desc nulls last,id),'[]'::jsonb) into items from page_rows;
 select coalesce(jsonb_agg(category order by category),'[]'::jsonb) into category_values from (select distinct a.category from public.achievements a where a.publication_state='published' and not a.is_archived order by a.category) categories;
 return jsonb_build_object('items',items,'page',page_value,'pageSize',size_value,'totalCount',total_value,'categories',category_values);
end $$;
revoke all on function public.search_public_achievements(text,integer,integer) from public,service_role;
grant execute on function public.search_public_achievements(text,integer,integer) to anon,authenticated;
commit;
