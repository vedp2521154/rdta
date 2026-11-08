-- Editors can attach private source references only to a frozen submission.
begin;
alter table private.content_evidence add column source_payload_hash text check(source_payload_hash is null or source_payload_hash ~ '^[0-9a-f]{64}$');

create function public.editor_attach_achievement_evidence(p_revision_id uuid,p_expected_version integer,p_source_summary text,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare caller uuid:=private.require_editor(); r private.content_revisions%rowtype; evidence_id uuid;
begin
 if nullif(btrim(p_source_summary),'') is null or length(p_source_summary)>1000 or (p_reference is not null and length(p_reference)>1000) then raise exception using errcode='22023',message='source summary or reference is invalid'; end if;
 select * into r from private.content_revisions where id=p_revision_id and content_kind='achievement' for update;
 if not found or r.revision_state<>'submitted' then raise exception using errcode='55000',message='evidence can be attached only to a submitted achievement'; end if;
 perform private.lock_club_entity(r.entity_id);
 if r.revision_version<>p_expected_version then raise exception using errcode='40001',message='revision changed; reload before attaching evidence'; end if;
 if (select count(*) from private.content_evidence where revision_id=r.id and evidence_scope='achievement_verification')>=20 then raise exception using errcode='54000',message='the evidence limit for this revision has been reached'; end if;
 insert into private.content_evidence(entity_id,revision_id,evidence_kind,evidence_scope,source_summary,permission_status,evidence_reference,source_payload_hash,reviewed_at)
 values(r.entity_id,r.id,'source','achievement_verification',btrim(p_source_summary),'pending',p_reference,private.club_payload_hash(r.payload),pg_catalog.now()) returning id into evidence_id;
 insert into private.audit_events(actor_id,entity_id,revision_id,action,changed_fields) values(caller,r.entity_id,r.id,'verify',jsonb_build_object('kind','achievement','evidence_attached',true));
 return evidence_id;
end $$;

create or replace function public.admin_read_achievement_review(p_revision_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=private.require_admin(); result jsonb;
begin
 select jsonb_build_object('revision_id',r.id,'entity_id',r.entity_id,'revision_version',r.revision_version,'state',r.revision_state,'evidence',coalesce((select jsonb_agg(jsonb_build_object('kind',v.evidence_kind,'scope',v.evidence_scope,'summary',v.source_summary,'reference',v.evidence_reference,'status',v.permission_status,'approved_at',v.approved_at,'matches_current_revision',coalesce((coalesce(v.source_payload_hash,v.approved_payload_hash)=private.club_payload_hash(r.payload) and v.approved_revision_version=r.revision_version),false)) order by v.review_sequence desc) from private.content_evidence v where v.revision_id=r.id),'[]'::jsonb))
 into result from private.content_revisions r where r.id=p_revision_id and r.content_kind='achievement';
 if result is null then raise exception using errcode='P0002',message='revision not found'; end if; return result;
end $$;

grant create on schema public to rdta_editorial_rpc_owner;
alter function public.editor_attach_achievement_evidence(uuid,integer,text,text) owner to rdta_editorial_rpc_owner;
alter function public.admin_read_achievement_review(uuid) owner to rdta_editorial_rpc_owner;
revoke create on schema public from rdta_editorial_rpc_owner;
revoke all on function public.editor_attach_achievement_evidence(uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.editor_attach_achievement_evidence(uuid,integer,text,text) to authenticated;
commit;
