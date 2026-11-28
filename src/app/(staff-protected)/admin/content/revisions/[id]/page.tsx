import type { Metadata } from "next";
import Link from "next/link";
import { ClubRevisionForm } from "@/components/admin/club-revision-form";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAdminClubReview, getClubRevision, getPublishedClubForRevision, listApprovedClubMedia, listEnabledLocalities } from "@/lib/data/admin/club-revisions";
import { publishClubRevisionAction, rejectClubRevisionAction, reopenClubRevisionAction, verifyClubRevisionAction } from "@/lib/data/admin/club-revision-actions";
import { validateClubPayload } from "@/lib/domain/club-revisions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Club revision", robots: { index: false, follow: false } };

const RESULT: Record<string, string> = {
  created: "Private draft created.", saved: "Draft saved.", submitted: "Revision submitted for review.", reopened: "Revision reopened as a draft.",
  verified: "Verification and permission decisions recorded for this revision.", rejected: "Revision rejected with feedback.", published: "Club revision published.",
  "refresh-pending": "Published; public refresh is pending.", invalid: "Check required publication fields, contact/schedule formats, verification date and current review blockers.",
  conflict: "This revision or public record changed in another session. Reload current content before continuing.",
  unavailable: "The editorial database is unavailable. No success was recorded.", failed: "The requested editorial action failed. Review the state and try again.",
};

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "not set";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export default async function ClubRevisionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ result?: string }> }) {
  const [{ id }, query, { staff }] = await Promise.all([params, searchParams, requireStaffCapability("content:draft")]);
  let revision: Awaited<ReturnType<typeof getClubRevision>>;
  try { revision = await getClubRevision(id); }
  catch { return <section className="editorial-page"><p className="eyebrow">Private content</p><h1>Revision unavailable</h1><p className="form-message" data-kind="error" role="alert">This revision could not be loaded. It may not exist, or the private database is unavailable.</p><Link className="text-link" href="/admin/clubs">Return to club administration</Link></section>; }
  const isAdmin = staff.role === "admin";
  let review: Awaited<ReturnType<typeof getAdminClubReview>> | null = null;
  if (isAdmin) { try { review = await getAdminClubReview(id); } catch { /* the administrator-only review details remain closed */ } }
  let localities: Awaited<ReturnType<typeof listEnabledLocalities>> = [];
  let approvedMedia: Awaited<ReturnType<typeof listApprovedClubMedia>> = [];
  if (revision.state === "draft") { try { [localities, approvedMedia] = await Promise.all([listEnabledLocalities(), listApprovedClubMedia()]); } catch { /* the form shows its missing approved options */ } }
  let liveClub: Awaited<ReturnType<typeof getPublishedClubForRevision>> = null;
  if (isAdmin && revision.base_public_version > 0) { try { liveClub = await getPublishedClubForRevision(revision.entity_id); } catch { /* the snapshot may be unpublished */ } }
  const editable = revision.state === "draft";
  const submitted = revision.state === "submitted";
  const latestEvidence = (scope: string) => review?.evidence.find((item) => item.scope === scope);
  const verification = latestEvidence("verification");
  const factualApproval = verification?.matches_current_revision ? verification : undefined;
  const permissionFor = (scope: string) => {
    const decision = latestEvidence(scope);
    if (decision?.matches_current_revision) return "approved";
    return decision?.status === "denied" ? "denied" : "pending";
  };
  const contactPermission = permissionFor("contact_permission");
  const locationPermission = permissionFor("location_permission");
  const blockers = [
    ...(!validateClubPayload(revision.payload, true).success ? ["Required public fields are incomplete or invalid."] : []),
    ...(!review?.fact_owner ? ["Administrator has not recorded a private fact owner."] : []),
    ...(!factualApproval ? ["Verify the club details and record the source."] : []),
    ...(contactPermission !== "approved" ? ["Confirm permission to publish the contact details."] : []),
    ...(locationPermission !== "approved" ? ["Confirm permission to publish the training address."] : []),
    ...(revision.base_public_version !== revision.current_public_version ? ["The public version changed after this draft began."] : []),
  ];
  const canPublish = isAdmin && submitted && blockers.length === 0;
  const changeFields: (keyof typeof revision.payload)[] = ["name", "slug", "locality_id", "address", "phone_e164", "whatsapp_e164", "email_public", "directions_url", "description", "joining_instructions", "schedule", "eligibility_text", "coach_summary", "cover_media_id", "club_state", "last_verified_on"];
  return <section className="editorial-page" aria-labelledby="revision-title">
    <p className="eyebrow">Club revision · {revision.state}</p><h1 id="revision-title">{revision.payload.name || "Untitled club"}</h1>
    <p className="intro-copy">Revision {revision.revision_number} · base public version {revision.base_public_version} · current public version {revision.current_public_version}</p>
    {query.result && RESULT[query.result] && <p className="form-message" data-kind={query.result === "saved" || query.result === "submitted" || query.result === "reopened" || query.result === "verified" || query.result === "rejected" || query.result === "published" ? "success" : query.result === "refresh-pending" ? "warning" : "error"} role={query.result === "conflict" || query.result === "invalid" || query.result === "failed" ? "alert" : "status"}>{RESULT[query.result]}{query.result === "conflict" && <> <Link href={`/admin/content/revisions/${id}`}>Reload current content.</Link></>}</p>}
    <p className="editorial-back"><Link href="/admin/clubs">← Club administration</Link></p>
    <div className="editorial-meta"><span>Created: <time dateTime={revision.created_at}>{new Date(revision.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</time></span>{revision.submitted_at && <span>Submitted: <time dateTime={revision.submitted_at}>{new Date(revision.submitted_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</time></span>}</div>
    {revision.rejection_reason && <p className="form-message" data-kind="warning" role="status">Administrator feedback: {revision.rejection_reason}</p>}
    {submitted && <p className="form-message" data-kind={revision.approval_state ? "success" : "warning"} role="status">Factual approval for the current revision: {revision.approval_state ? "recorded" : "pending"}. {isAdmin ? "Detailed evidence is visible in the review panel." : "Editors cannot see private identities or evidence."}</p>}
    {editable && <ClubRevisionForm revisionId={id} revisionVersion={revision.revision_version} payload={revision.payload} factOwner={isAdmin ? review?.fact_owner : null} ownerRecorded={revision.fact_owner_recorded} isAdmin={isAdmin} localities={localities} approvedMedia={approvedMedia} />}
    <div className="action-row editorial-actions"><Link className="button-secondary" href={`/admin/content/preview/${id}`}>Private preview</Link>
      {(revision.state === "rejected" || submitted) && <form action={reopenClubRevisionAction}><input name="revisionId" type="hidden" value={id} /><input name="revisionVersion" type="hidden" value={revision.revision_version} /><PendingSubmitButton className="button-secondary" pendingLabel="Reopening…">Reopen for changes</PendingSubmitButton></form>}
    </div>
    {isAdmin && submitted && <section className="editorial-review" aria-labelledby="review-title"><p className="eyebrow">Administrator review</p><h2 id="review-title">Review club details</h2>
      <p>You can review this submission as {staff.display_name}. Check the private preview against the club’s confirmation or official listing, then record the source and publication permissions below.</p>
      {liveClub && <ul className="editorial-change-summary">{changeFields.flatMap((field) => JSON.stringify(liveClub.payload[field] ?? null) === JSON.stringify(revision.payload[field] ?? null) ? [] : <li key={field}><strong>{String(field).replaceAll("_", " ")}:</strong> approved {displayValue(liveClub.payload[field])} → proposed {displayValue(revision.payload[field])}</li>)}</ul>}
      {review ? <><div className="approval-blockers" role="status"><strong>{canPublish ? "No current blockers." : "Publication blockers"}</strong>{blockers.length > 0 && <ul>{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>}</div>
        {review.evidence.length ? <ul className="editorial-evidence">{review.evidence.map((item, index) => <li key={`${item.scope}-${index}`}><strong>{item.scope.replaceAll("_", " ")} · {item.status ?? "unrecorded"} · {item.matches_current_revision ? "matches this revision" : "stale for this revision"}</strong><p>{item.summary}</p>{item.reference && <p>Private reference: {item.reference}</p>}{item.notes && <p>Private notes: {item.notes}</p>}{item.approved_at && <time dateTime={item.approved_at}>{new Date(item.approved_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</time>}</li>)}</ul> : <p>No verification or permission records are attached to this revision.</p>}
      </> : <p className="form-message" data-kind="error" role="alert">Administrator review details are unavailable. Review controls stay protected.</p>}
      {review && <form key={revision.revision_version} action={verifyClubRevisionAction} className="form-stack editorial-review-form"><input name="revisionId" type="hidden" value={id} /><input name="revisionVersion" type="hidden" value={revision.revision_version} /><h3>Record facts and permissions</h3>
        <label className="form-field"><span>Staff member responsible <strong>Required</strong></span><input className="form-control" maxLength={160} name="factOwner" defaultValue={review.fact_owner ?? ""} required /><small>Enter your name if you checked the details and will keep them up to date.</small></label>
        <label className="form-field"><span>How did you verify the details? <strong>Required</strong></span><textarea className="form-control" maxLength={1000} name="sourceSummary" defaultValue={factualApproval?.summary ?? ""} required rows={3} /><small>Summarize what you confirmed and where you checked it.</small></label>
        <div className="editorial-field-grid">
          <label className="form-field"><span>Public contact permission</span><select className="form-control" name="contactPermission" defaultValue={contactPermission}><option value="pending">Pending confirmation</option><option value="approved">Approved for public use</option><option value="denied">Denied</option></select><small>Confirm that the listed phone, WhatsApp or email can appear on the website.</small></label>
          <label className="form-field"><span>Training location permission</span><select className="form-control" name="locationPermission" defaultValue={locationPermission}><option value="pending">Pending confirmation</option><option value="approved">Approved for public use</option><option value="denied">Denied</option></select><small>Confirm the training address and permission to publish it.</small></label>
        </div>
        <details className="club-form-section" open={Boolean(factualApproval?.reference || factualApproval?.notes)}>
          <summary><span>Private reference and notes</span><small>Optional</small></summary>
          <div className="form-stack">
            <label className="form-field"><span>Source link or reference</span><input className="form-control" maxLength={1000} name="reference" defaultValue={factualApproval?.reference ?? ""} /></label>
            <label className="form-field"><span>Review notes</span><textarea className="form-control" maxLength={2000} name="reviewNotes" defaultValue={factualApproval?.notes ?? ""} rows={3} /></label>
          </div>
        </details>
        <p className="editorial-subtle">Approval is bound to this exact submitted revision. Material contact, address or permission changes require fresh review. The administrator actor and decision are recorded.</p>
        <PendingSubmitButton className="button-secondary" pendingLabel="Recording review…">Record verification and permissions</PendingSubmitButton>
      </form>}
      {review && <div className="editorial-decision-grid"><form action={rejectClubRevisionAction} className="form-stack"><input name="revisionId" type="hidden" value={id} /><input name="revisionVersion" type="hidden" value={revision.revision_version} /><label className="form-field"><span>Reason for rejection</span><textarea className="form-control" maxLength={1000} name="reason" required rows={3} /></label><p>Rejecting keeps the current public version live and records the reason in the private decision history.</p><PendingSubmitButton className="button-secondary" pendingLabel="Rejecting…">Reject with reason</PendingSubmitButton></form>
        <form action={publishClubRevisionAction} className="form-stack"><input name="revisionId" type="hidden" value={id} /><input name="revisionVersion" type="hidden" value={revision.revision_version} /><input name="publicVersion" type="hidden" value={revision.base_public_version} /><p>Publishing replaces the public snapshot with these reviewed facts. Confirm after checking the facts and permissions above.</p><PendingSubmitButton className="button-primary" disabled={!canPublish} pendingLabel="Publishing…">Publish approved revision</PendingSubmitButton></form></div>}
    </section>}
    <p className="editorial-subtle">Revision version {revision.revision_version}. Every save, submission, review and publication uses expected versions; stale changes fail without overwriting newer content.</p>
  </section>;
}
