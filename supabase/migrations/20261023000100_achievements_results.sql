-- Milestone 9: achievements use the shared private revision/evidence/audit model.
-- The public table remains a deliberately small, approved snapshot.
begin;

create or replace function private.achievement_payload_is_valid(p jsonb, require_complete boolean default false)
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare k text;
begin
 if jsonb_typeof(p)<>'object' or p->>'kind'<>'achievement' or p->>'schema_version'<>'1' then return false; end if;
 for k in select jsonb_object_keys(p) loop
   if k not in ('kind','schema_version','title','slug','subject_type','approved_subject_name','event_name','date_precision','event_date','event_year','venue','category','result','description','media_id') then return false; end if;
 end loop;
 if coalesce(length(p->>'title'),0)>180 or coalesce(length(p->>'slug'),0)>100 or coalesce(p->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
   or coalesce(length(p->>'approved_subject_name'),0)>160 or coalesce(length(p->>'event_name'),0)>180
   or coalesce(length(p->>'venue'),0)>240 or coalesce(length(p->>'category'),0)>120 or coalesce(length(p->>'result'),0)>500
   or coalesce(length(p->>'description'),0)>3000 then return false; end if;
 if not coalesce(p->>'subject_type' in ('association','team','individual'),false) or not coalesce(p->>'date_precision' in ('exact','year_only'),false) then return false; end if;
 if p->>'date_precision'='exact' then
   if nullif(p->>'event_date','') is null or nullif(p->>'event_year','') is not null then return false; end if;
   begin perform (p->>'event_date')::date; exception when others then return false; end;
 else
   if nullif(p->>'event_date','') is not null or nullif(p->>'event_year','') is null then return false; end if;
   begin if (p->>'event_year')::integer not between 1900 and 2200 then return false; end if; exception when others then return false; end;
 end if;
 if p->>'subject_type'='individual' and nullif(btrim(p->>'approved_subject_name'),'') is null then return false; end if;
 if require_complete and (nullif(btrim(p->>'title'),'') is null or nullif(btrim(p->>'event_name'),'') is null or nullif(btrim(p->>'category'),'') is null or nullif(btrim(p->>'result'),'') is null) then return false; end if;
 return true;
end $$;

alter table private.content_evidence drop constraint if exists content_evidence_evidence_scope_check;
alter table private.content_evidence add constraint content_evidence_evidence_scope_check check(evidence_scope in ('general','verification','contact_permission','location_permission','site_settings','activity_verification','achievement_verification','achievement_permission'));
create or replace function private.bind_evidence_revision_version() returns trigger language plpgsql security invoker set search_path='' as $$
declare r private.content_revisions%rowtype;
begin
 if new.revision_id is not null and new.evidence_scope in ('verification','contact_permission','location_permission','activity_verification','achievement_verification','achievement_permission') then
  select * into r from private.content_revisions where id=new.revision_id;
  new.approved_revision_version:=case when r.revision_state='submitted' then r.revision_version else null end;
 else new.approved_revision_version:=null; end if;
 return new;
end $$;

grant select,insert,update on public.achievements to rdta_editorial_rpc_owner;
grant execute on function private.achievement_payload_is_valid(jsonb,boolean) to rdta_editorial_rpc_owner;

create function public.editor_list_achievement_revisions() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=private.require_editor(); result jsonb;
begin
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'entity_id',r.entity_id,'revision_number',r.revision_number,'revision_version',r.revision_version,'state',r.revision_state,'title',r.payload->>'title','slug',r.payload->>'slug','base_public_version',r.base_public_version,'current_public_version',e.current_public_version,'created_at',r.created_at,'updated_at',r.updated_at,'submitted_at',r.submitted_at,'rejection_reason',r.rejection_reason) order by r.updated_at desc,r.id),'[]'::jsonb)
 into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id where r.content_kind='achievement';
 return result;
end $$;

create function public.editor_read_achievement_revision(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=private.require_editor(); result jsonb; rid uuid:=p_revision_id;
begin
 select jsonb_build_object('id',r.id,'entity_id',r.entity_id,'revision_number',r.revision_number,'revision_version',r.revision_version,'state',r.revision_state,'title',r.payload->>'title','slug',r.payload->>'slug','base_public_version',r.base_public_version,'current_public_version',e.current_public_version,'created_at',r.created_at,'updated_at',r.updated_at,'submitted_at',r.submitted_at,'rejection_reason',r.rejection_reason,'payload',r.payload,'publication_state',a.publication_state,'is_archived',a.is_archived)
 into result from private.content_revisions r join private.content_entities e on e.id=r.entity_id left join public.achievements a on a.id=r.entity_id where r.id=rid and r.content_kind='achievement';
 if result is null then raise exception using errcode='P0002',message='revision not found'; end if; return result;
end $$;

create function public.editor_create_achievement_draft(p_entity_id uuid,p_expected_public_version integer,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_editor(); eid uuid:=p_entity_id; basev integer; rid uuid; rev private.content_revisions%rowtype; n integer;
begin
 if not private.achievement_payload_is_valid(p_payload,false) then raise exception using errcode='22023',message='invalid achievement draft'; end if;
 if eid is null then if p_expected_public_version is not null then raise exception using errcode='22023',message='new content must not include a public version'; end if; insert into private.content_entities(content_kind,verification_state) values('achievement','pending') returning id into eid; basev:=0;
 else perform private.lock_club_entity(eid); select current_public_version into basev from private.content_entities where id=eid and content_kind='achievement' for update; if not found or basev is distinct from p_expected_public_version then raise exception using errcode='40001',message='public content changed; reload before editing'; end if; end if;
 select * into rev from private.content_revisions where content_kind='achievement' and entity_id=eid and revision_state in ('draft','submitted') for update;
 if rev.id is not null then return jsonb_build_object('id',rev.id,'entity_id',eid,'revision_version',rev.revision_version,'base_public_version',basev); end if;
 select coalesce(max(revision_number),0)+1 into n from private.content_revisions where entity_id=eid;
 insert into private.content_revisions(entity_id,content_kind,schema_version,payload,base_public_version,revision_number,author_id) values(eid,'achievement',1,p_payload,basev,n,caller) returning id into rid;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,eid,rid,'create',jsonb_build_array('achievement draft'));
 return jsonb_build_object('id',rid,'entity_id',eid,'revision_version',1,'base_public_version',basev);
end $$;

create function public.editor_save_achievement_draft(p_revision_id uuid,p_expected_version integer,p_payload jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_editor(); r private.content_revisions%rowtype; v integer;
begin
 if p_expected_version is null or not private.achievement_payload_is_valid(p_payload,false) then raise exception using errcode='22023',message='invalid achievement revision'; end if;
 select * into r from private.content_revisions where id=p_revision_id and content_kind='achievement' for update; if not found then raise exception using errcode='P0002',message='revision not found'; end if;
 perform private.lock_club_entity(r.entity_id); if r.revision_state<>'draft' then raise exception using errcode='55000',message='only drafts can be saved'; end if; if r.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload it before saving'; end if;
 update private.content_revisions set payload=p_payload,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=r.id returning revision_version into v;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,r.entity_id,r.id,'save',jsonb_build_array('achievement draft')); return v;
end $$;

create function public.editor_submit_achievement_revision(p_revision_id uuid,p_expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_editor(); r private.content_revisions%rowtype; v integer; s text;
begin
 select * into r from private.content_revisions where id=p_revision_id and content_kind='achievement' for update; if not found or r.revision_state<>'draft' then raise exception using errcode='55000',message='only an open achievement draft can be submitted'; end if;
 perform private.lock_club_entity(r.entity_id); if r.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload before submission'; end if;
 if not private.achievement_payload_is_valid(r.payload,true) then raise exception using errcode='23514',message='required achievement fields are incomplete'; end if; s:=r.payload->>'slug';
 if exists(select 1 from public.achievements where lower(slug)=lower(s) and id<>r.entity_id) or exists(select 1 from private.content_revisions x where x.entity_id<>r.entity_id and x.content_kind='achievement' and x.revision_state in ('draft','submitted') and lower(x.payload->>'slug')=lower(s)) then raise exception using errcode='23505',message='achievement slug is already used'; end if;
 update private.content_revisions set revision_state='submitted',submitted_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=r.id returning revision_version into v;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,r.entity_id,r.id,'submit',jsonb_build_array('achievement revision')); return v;
end $$;

create function public.editor_reopen_achievement_revision(p_revision_id uuid,p_expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_editor(); r private.content_revisions%rowtype; v integer;
begin
 select * into r from private.content_revisions where id=p_revision_id and content_kind='achievement' for update; if not found or r.revision_state not in ('submitted','rejected') then raise exception using errcode='55000',message='only submitted or rejected revisions can be reopened'; end if;
 perform private.lock_club_entity(r.entity_id); if r.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload it first'; end if;
 update private.content_revisions set revision_state='draft',submitted_at=null,decision_actor_id=null,decided_at=null,rejection_reason=null,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=r.id returning revision_version into v;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,r.entity_id,r.id,'reopen',jsonb_build_array('achievement revision')); return v;
end $$;

create function public.admin_read_achievement_review(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=private.require_admin(); result jsonb;
begin
 select jsonb_build_object('revision_id',r.id,'entity_id',r.entity_id,'revision_version',r.revision_version,'state',r.revision_state,'evidence',coalesce((select jsonb_agg(jsonb_build_object('kind',v.evidence_kind,'scope',v.evidence_scope,'summary',v.source_summary,'reference',v.evidence_reference,'status',v.permission_status,'approved_at',v.approved_at,'matches_current_revision',coalesce(v.permission_status='approved' and v.approved_payload_hash=private.club_payload_hash(r.payload) and v.approved_revision_version=r.revision_version,false)) order by v.review_sequence desc) from private.content_evidence v where v.revision_id=r.id),'[]'::jsonb))
 into result from private.content_revisions r where r.id=p_revision_id and r.content_kind='achievement';
 if result is null then raise exception using errcode='P0002',message='revision not found'; end if; return result;
end $$;

create function public.admin_record_achievement_review(p_revision_id uuid,p_expected_version integer,p_source_summary text,p_reference text,p_verification_status text,p_permission_status text) returns void language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_admin(); r private.content_revisions%rowtype;
begin
 if nullif(btrim(p_source_summary),'') is null or length(p_source_summary)>1000 or (p_reference is not null and length(p_reference)>1000) or p_verification_status not in ('pending','approved','denied') or p_permission_status not in ('not_applicable','pending','approved','denied') then raise exception using errcode='22023',message='review source or permission status is invalid'; end if;
 select * into r from private.content_revisions where id=p_revision_id and content_kind='achievement' for update; if not found or r.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted achievements can be reviewed'; end if;
 perform private.lock_club_entity(r.entity_id); if r.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload before recording review'; end if;
 if r.payload->>'subject_type'='individual' and p_permission_status='not_applicable' then raise exception using errcode='23514',message='individual publication requires a recorded permission decision'; end if;
 insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,evidence_reference,approved_by,approved_at,approved_payload_hash,reviewed_at) values(r.entity_id,r.id,'verification','achievement_verification',btrim(p_source_summary),p_verification_status,p_reference,case when p_verification_status='approved' then caller else null end,case when p_verification_status='approved' then pg_catalog.now() else null end,case when p_verification_status='approved' then private.club_payload_hash(r.payload) else null end,pg_catalog.now());
 if r.payload->>'subject_type'='individual' then insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,evidence_reference,approved_by,approved_at,approved_payload_hash,reviewed_at) values(r.entity_id,r.id,'permission','achievement_permission','Individual name publication permission record',p_permission_status,p_reference,case when p_permission_status='approved' then caller else null end,case when p_permission_status='approved' then pg_catalog.now() else null end,case when p_permission_status='approved' then private.club_payload_hash(r.payload) else null end,pg_catalog.now()); end if;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,r.entity_id,r.id,'verify',jsonb_build_object('kind','achievement','verification',p_verification_status,'permission',p_permission_status));
end $$;

create function public.admin_reject_achievement_revision(p_revision_id uuid,p_expected_version integer,p_reason text) returns integer language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_admin(); r private.content_revisions%rowtype; why text:=btrim(coalesce(p_reason,'')); v integer;
begin
 if length(why) not between 5 and 1000 then raise exception using errcode='22023',message='provide a short review reason'; end if;
 select * into r from private.content_revisions where id=p_revision_id and content_kind='achievement' for update; if not found or r.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted revisions can be rejected'; end if;
 perform private.lock_club_entity(r.entity_id); if r.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload it first'; end if;
 update private.content_revisions set revision_state='rejected',decision_actor_id=caller,decided_at=pg_catalog.now(),rejection_reason=why,revision_version=revision_version+1,updated_at=pg_catalog.now() where id=r.id returning revision_version into v;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,r.entity_id,r.id,'reject',jsonb_build_object('reason',why)); return v;
end $$;

create function public.admin_publish_achievement_revision(p_revision_id uuid,p_expected_version integer,p_expected_public_version integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_admin(); r private.content_revisions%rowtype; e private.content_entities%rowtype; p jsonb; v integer; s text;
begin
 select * into r from private.content_revisions where id=p_revision_id and content_kind='achievement' for update; if not found or r.revision_state<>'submitted' then raise exception using errcode='55000',message='only submitted revisions can be published'; end if;
 perform private.lock_club_entity(r.entity_id); select * into e from private.content_entities where id=r.entity_id and content_kind='achievement' for update;
 if not found or r.revision_version<>p_expected_version or r.base_public_version<>p_expected_public_version or e.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='public content changed; reload before publication'; end if;
 p:=r.payload; if not private.achievement_payload_is_valid(p,true) then raise exception using errcode='23514',message='revision is missing required result fields'; end if;
 if not exists(select 1 from private.content_evidence x where x.revision_id=r.id and x.evidence_scope='achievement_verification' and x.permission_status='approved' and x.approved_by is not null and x.approved_payload_hash=private.club_payload_hash(p) and x.approved_revision_version=r.revision_version) then raise exception using errcode='23514',message='administrator verification of this exact revision is required'; end if;
 if p->>'subject_type'='individual' and not exists(select 1 from private.content_evidence x where x.revision_id=r.id and x.evidence_scope='achievement_permission' and x.permission_status='approved' and x.approved_by is not null and x.approved_payload_hash=private.club_payload_hash(p) and x.approved_revision_version=r.revision_version) then raise exception using errcode='23514',message='approved individual publication permission for this exact revision is required'; end if;
 if nullif(p->>'media_id','') is not null and not exists(select 1 from public.media_assets m where m.id=(p->>'media_id')::uuid and m.publication_state='published' and not m.is_archived and m.category='achievement') then raise exception using errcode='23514',message='achievement media must already be approved and public'; end if;
 v:=e.current_public_version+1; s:=p->>'slug';
 insert into public.achievements(id,title,slug,subject_type,approved_subject_name,event_name,date_precision,event_date,event_year,venue,category,result,description,media_id,publication_state,is_archived,public_version,published_at)
 values(e.id,p->>'title',s,p->>'subject_type',nullif(p->>'approved_subject_name',''),p->>'event_name',p->>'date_precision',nullif(p->>'event_date','')::date,nullif(p->>'event_year','')::smallint,nullif(p->>'venue',''),p->>'category',p->>'result',nullif(p->>'description',''),nullif(p->>'media_id','')::uuid,'published',false,v,pg_catalog.now())
 on conflict(id) do update set title=excluded.title,slug=excluded.slug,subject_type=excluded.subject_type,approved_subject_name=excluded.approved_subject_name,event_name=excluded.event_name,date_precision=excluded.date_precision,event_date=excluded.event_date,event_year=excluded.event_year,venue=excluded.venue,category=excluded.category,result=excluded.result,description=excluded.description,media_id=excluded.media_id,publication_state='published',is_archived=false,public_version=excluded.public_version,published_at=excluded.published_at;
 update private.content_entities set current_public_version=v,verification_state='verified' where id=e.id;
 update private.content_revisions set revision_state='published',decision_actor_id=caller,decided_at=pg_catalog.now(),revision_version=revision_version+1,updated_at=pg_catalog.now() where id=r.id;
 insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,approved_by,approved_at) values(e.id,r.id,'approval','achievement_verification','Administrator publication decision','approved',caller,pg_catalog.now());
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,e.id,r.id,'achievement_publish',jsonb_build_array('achievement snapshot'));
 return jsonb_build_object('entity_id',e.id,'slug',s,'public_version',v);
end $$;

create function public.admin_set_achievement_visibility(p_entity_id uuid,p_expected_public_version integer,p_operation text) returns integer language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_admin(); e private.content_entities%rowtype; v integer;
begin
 if p_operation not in ('unpublish','archive','unarchive') then raise exception using errcode='22023',message='invalid visibility operation'; end if;
 perform private.lock_club_entity(p_entity_id); select * into e from private.content_entities where id=p_entity_id and content_kind='achievement' for update;
 if not found or e.current_public_version<>p_expected_public_version then raise exception using errcode='40001',message='content changed; reload before updating visibility'; end if;
 if not exists(select 1 from public.achievements where id=e.id) then raise exception using errcode='P0002',message='published achievement not found'; end if;
 v:=e.current_public_version+1;
 if p_operation='unpublish' then update public.achievements set publication_state='unpublished',published_at=null,public_version=v where id=e.id; elsif p_operation='archive' then update public.achievements set is_archived=true,public_version=v where id=e.id; else update public.achievements set is_archived=false,public_version=v where id=e.id; end if;
 update private.content_entities set current_public_version=v,verification_state=case when p_operation='unpublish' then 'pending' else verification_state end where id=e.id;
 insert into private.audit_events(actor_id,entity_id,action,changed_fields) values(caller,e.id,'achievement_'||p_operation,jsonb_build_array('achievement visibility'));
 return v;
end $$;

-- The RPC owner needs temporary CREATE permission for these ownership transfers.
grant create on schema public to rdta_editorial_rpc_owner;
alter function public.editor_list_achievement_revisions() owner to rdta_editorial_rpc_owner;
alter function public.editor_read_achievement_revision(uuid) owner to rdta_editorial_rpc_owner;
alter function public.editor_create_achievement_draft(uuid,integer,jsonb) owner to rdta_editorial_rpc_owner;
alter function public.editor_save_achievement_draft(uuid,integer,jsonb) owner to rdta_editorial_rpc_owner;
alter function public.editor_submit_achievement_revision(uuid,integer) owner to rdta_editorial_rpc_owner;
alter function public.editor_reopen_achievement_revision(uuid,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_read_achievement_review(uuid) owner to rdta_editorial_rpc_owner;
alter function public.admin_record_achievement_review(uuid,integer,text,text,text,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_reject_achievement_revision(uuid,integer,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_publish_achievement_revision(uuid,integer,integer) owner to rdta_editorial_rpc_owner;
alter function public.admin_set_achievement_visibility(uuid,integer,text) owner to rdta_editorial_rpc_owner;

revoke all on function public.editor_list_achievement_revisions(),public.editor_read_achievement_revision(uuid),public.editor_create_achievement_draft(uuid,integer,jsonb),public.editor_save_achievement_draft(uuid,integer,jsonb),public.editor_submit_achievement_revision(uuid,integer),public.editor_reopen_achievement_revision(uuid,integer),public.admin_read_achievement_review(uuid),public.admin_record_achievement_review(uuid,integer,text,text,text,text),public.admin_reject_achievement_revision(uuid,integer,text),public.admin_publish_achievement_revision(uuid,integer,integer),public.admin_set_achievement_visibility(uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.editor_list_achievement_revisions(),public.editor_read_achievement_revision(uuid),public.editor_create_achievement_draft(uuid,integer,jsonb),public.editor_save_achievement_draft(uuid,integer,jsonb),public.editor_submit_achievement_revision(uuid,integer),public.editor_reopen_achievement_revision(uuid,integer) to authenticated;
grant execute on function public.admin_read_achievement_review(uuid),public.admin_record_achievement_review(uuid,integer,text,text,text,text),public.admin_reject_achievement_revision(uuid,integer,text),public.admin_publish_achievement_revision(uuid,integer,integer),public.admin_set_achievement_visibility(uuid,integer,text) to authenticated;
revoke create on schema public from rdta_editorial_rpc_owner;

commit;
