import { ActivityReviewEvidence } from "@/components/admin/activity-review-evidence";
import { ActivityPreview } from "@/components/admin/activity-preview";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityEditorForm } from "@/components/admin/activity-editor-form";
import { activityRevisionOperationAction, activityVisibilityAction } from "@/lib/data/admin/activity-actions";
import { ActivityNotFound,getActivityReview,getActivityRevision } from "@/lib/data/admin/activities";
import { requireStaffCapability } from "@/lib/auth/staff-context";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Notice revision",robots:{index:false,follow:false}};
export default async function NoticeRevisionPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{result?:string}>}) {
  const {staff}=await requireStaffCapability("content:draft"); const {id}=await params; const {result}=await searchParams; let revision;
  try { revision=await getActivityRevision("notice",id); } catch (error) { if (error instanceof ActivityNotFound) notFound(); throw error; }
  const submitted=revision.state==="submitted"; let review=null;
  if(submitted&&staff.role==="admin"){try{review=await getActivityReview("notice",id);}catch{review=null;}}
  return <section className="editorial-page"><p className="eyebrow">Notice revision · {revision.state}</p><h1>{revision.payload.title||"Untitled notice"}</h1>
    {result&&<p className="form-message" data-kind={["published","rejected","reopened","saved","submitted","verified"].includes(result)?"success":"warning"} role="status">Operation result: {result.replaceAll("-"," ")}.</p>}
    {revision.rejection_reason&&<p className="editorial-rejection">Administrator feedback: {revision.rejection_reason}</p>}
    {(revision.state === "draft" || revision.state === "submitted") && revision.base_public_version !== revision.current_public_version && <p className="form-message" data-kind="error" role="alert">This revision is based on an older public version. Start again from the current approved notice.</p>}
    {revision.state==="draft"?<ActivityEditorForm kind="notice" payload={revision.payload.kind==="notice"?revision.payload:undefined} revisionId={id} revisionVersion={revision.revision_version} entityId={revision.entity_id} publicVersion={revision.base_public_version} result={result}/>:<ActivityPreview payload={revision.payload} />}
    {submitted&&<div className="admin-review-panel"><h2>Administrator review</h2><p>{review?`Private review evidence records: ${review.evidence.length}.`:staff.role==="admin"?"Review evidence is temporarily unavailable.":"Only an administrator can access review evidence."}</p>
      {staff.role === "admin" && review && <ActivityReviewEvidence review={review} />}
      {staff.role==="admin"&&<><form action={activityRevisionOperationAction} className="form-stack"><input type="hidden" name="kind" value="notice"/><input type="hidden" name="revisionId" value={id}/><input type="hidden" name="revisionVersion" value={revision.revision_version}/><label className="form-field"><span>Source and verification summary</span><textarea className="form-control" name="sourceSummary" required maxLength={1000}/></label><label className="form-field"><span>Source reference</span><input className="form-control" type="url" name="sourceReference" maxLength={1000}/></label><label className="form-field"><span>Verification status</span><select className="form-control" name="verificationStatus"><option value="pending">Pending</option><option value="approved">Approved for this exact revision</option><option value="denied">Denied</option></select></label><button className="button-secondary" name="operation" value="verify">Record verification</button></form><form action={activityRevisionOperationAction} className="form-stack"><input type="hidden" name="kind" value="notice"/><input type="hidden" name="revisionId" value={id}/><input type="hidden" name="revisionVersion" value={revision.revision_version}/><input type="hidden" name="publicVersion" value={revision.base_public_version}/><button className="button-primary" name="operation" value="publish" disabled={!review?.evidence[0]?.matches_current_revision || review.evidence[0].status !== "approved"}>Publish verified notice</button></form><form action={activityRevisionOperationAction} className="form-stack"><input type="hidden" name="kind" value="notice"/><input type="hidden" name="revisionId" value={id}/><input type="hidden" name="revisionVersion" value={revision.revision_version}/><label className="form-field"><span>Reason for rejection</span><textarea className="form-control" name="reason" required minLength={5} maxLength={1000}/></label><button className="button-danger" name="operation" value="reject">Reject with reason</button></form></>}
      <form action={activityRevisionOperationAction}><input type="hidden" name="kind" value="notice"/><input type="hidden" name="revisionId" value={id}/><input type="hidden" name="revisionVersion" value={revision.revision_version}/><button className="button-secondary" name="operation" value="reopen">Reopen revision</button></form>
    </div>}
    {revision.state==="rejected"&&<form action={activityRevisionOperationAction}><input type="hidden" name="kind" value="notice"/><input type="hidden" name="revisionId" value={id}/><input type="hidden" name="revisionVersion" value={revision.revision_version}/><button className="button-secondary" name="operation" value="reopen">Reopen revision</button></form>}
    {revision.state==="published"&&<><p><Link className="button-primary" href={`/admin/notices/new?entityId=${revision.entity_id}`}>Create a new revision from live notice</Link></p>{staff.role==="admin"&&revision.publication_state==="published"&&<div className="action-row">{[
      "unpublish" as const,
      ...(!revision.is_archived ? (["archive"] as const) : []),
      ...(revision.is_archived ? (["unarchive"] as const) : []),
    ].map(operation=><form action={activityVisibilityAction} key={operation}><input type="hidden" name="kind" value="notice"/><input type="hidden" name="entityId" value={revision.entity_id}/><input type="hidden" name="slug" value={revision.slug??""}/><input type="hidden" name="publicVersion" value={revision.current_public_version}/><button className="button-secondary" name="operation" value={operation}>{operation}</button></form>)}</div>}</>}
  </section>;
}
