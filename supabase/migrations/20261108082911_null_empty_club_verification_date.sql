create or replace function public.editor_list_admin_clubs(p_query text default '', p_page integer default 1, p_page_size integer default 20)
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
        'last_verified_on',coalesce(c.last_verified_on::text,nullif(r.payload->>'last_verified_on','')),
        'verification_overdue',coalesce(coalesce(c.last_verified_on::text,nullif(r.payload->>'last_verified_on',''))::date < ((pg_catalog.now() at time zone 'Asia/Kolkata')::date - 90), false),
        'updated_at',coalesce(r.updated_at,c.updated_at,e.updated_at)) item
    from private.content_entities e left join public.clubs c on c.id=e.id
    left join lateral (select rev.* from private.content_revisions rev where rev.entity_id=e.id and rev.content_kind='club' and rev.revision_state in ('draft','submitted','rejected') order by rev.created_at desc limit 1) r on true
    left join public.localities l on l.id=coalesce(c.locality_id,case when r.payload->>'locality_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then (r.payload->>'locality_id')::uuid else null end)
    where e.content_kind='club' and (q='' or coalesce(c.name,r.payload->>'name','') ilike '%'||replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_')||'%' or coalesce(l.label,'') ilike '%'||replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_')||'%')
    order by name,e.id offset (pg-1)*sz limit sz
  ) rows;
  return jsonb_build_object('items',result,'totalCount',total,'page',pg,'pageSize',sz);
end; $$;