import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listClubRevisions } from "@/lib/data/admin/club-revisions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Editorial content", robots: { index: false, follow: false } };

const STATE_LABEL: Record<string, string> = { draft: "Draft", submitted: "Submitted for review", rejected: "Changes requested", published: "Published", superseded: "Superseded" };

export default async function EditorialHome() {
  const { staff } = await requireStaffCapability("content:draft");
  let revisions: Awaited<ReturnType<typeof listClubRevisions>> = [];
  let unavailable = false;
  try { revisions = await listClubRevisions(); } catch { unavailable = true; }
  return <section className="editorial-page" aria-labelledby="editorial-title">
    <p className="eyebrow">Staff content</p><h1 id="editorial-title">Editorial workflow</h1>
    <p className="intro-copy">Create a private club revision, preview it, and send it for administrator review. Public pages change only after publication.</p>
    <div className="action-row editorial-actions"><Link className="button-primary" href="/admin/content/clubs/new">Create club draft</Link><Link className="button-secondary" href="/admin/clubs">Club administration</Link></div>
    {unavailable ? <p className="form-message" data-kind="error" role="alert">Private revisions are unavailable. Try again after the database connection is restored.</p> : null}
    {!unavailable && revisions.length === 0 ? <p className="editorial-empty">There are no club revisions yet.</p> : null}
    <ul className="editorial-list" aria-label="Club revisions">{revisions.map((revision) => <li key={revision.id}>
      <div><strong>{revision.name || "Untitled club"}</strong><p>{STATE_LABEL[revision.state]} · revision {revision.revision_number} · updated <time dateTime={revision.updated_at}>{new Date(revision.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</time></p>
        {revision.rejection_reason && <p className="editorial-rejection">Administrator feedback: {revision.rejection_reason}</p>}
        {revision.state === "submitted" && <p className="editorial-subtle">Verification {revision.approval_state ? "approved" : "pending"}</p>}
      </div><Link className="text-link" href={`/admin/content/revisions/${revision.id}`}>{revision.state === "submitted" && staff.role === "admin" ? "Review revision" : "Open revision"}<span aria-hidden="true"> →</span></Link>
    </li>)}</ul>
    <p className="editorial-subtle">Only the approved public snapshot appears on the website. Draft and submitted content stays private.</p>
  </section>;
}
