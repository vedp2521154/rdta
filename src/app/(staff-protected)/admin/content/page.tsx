import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listClubRevisions, type ClubRevisionSummary } from "@/lib/data/admin/club-revisions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Editorial content", robots: { index: false, follow: false } };

const STATE_LABEL: Record<string, string> = { draft: "Draft", submitted: "Submitted for review", rejected: "Changes requested", published: "Published", superseded: "Superseded" };
const revisionDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function EditorialHome() {
  const { staff } = await requireStaffCapability("content:draft");
  let revisions: Awaited<ReturnType<typeof listClubRevisions>> = [];
  let unavailable = false;
  try { revisions = await listClubRevisions(); } catch { unavailable = true; }
  const byClub = new Map<string, ClubRevisionSummary[]>();
  for (const revision of revisions) {
    const history = byClub.get(revision.entity_id);
    if (history) history.push(revision);
    else byClub.set(revision.entity_id, [revision]);
  }
  return <section className="editorial-page" aria-labelledby="editorial-title">
    <p className="eyebrow">Staff content</p><h1 id="editorial-title">Editorial workflow</h1>
    <p className="intro-copy">Create a private club revision, preview it, and send it for administrator review. Public pages change only after publication.</p>
    <div className="action-row editorial-actions"><Link className="button-primary" href="/admin/content/clubs/new">Create club draft</Link><Link className="button-secondary" href="/admin/clubs">Club administration</Link></div>
    {unavailable ? <p className="form-message" data-kind="error" role="alert">Private revisions are unavailable. Try again after the database connection is restored.</p> : null}
    {!unavailable && revisions.length === 0 ? <p className="editorial-empty">There are no club revisions yet.</p> : null}
    <ul className="editorial-list" aria-label="Club revisions">
      {Array.from(byClub, ([clubId, revisions]) => {
        const [latest, ...history] = revisions.sort((a, b) => b.revision_number - a.revision_number);
        return <li key={clubId}>
          <div>
            <strong>{latest.name || "Untitled club"}</strong>
            <p>{STATE_LABEL[latest.state]} · revision {latest.revision_number} · updated <time dateTime={latest.updated_at}>{revisionDate.format(new Date(latest.updated_at))}</time></p>
            {latest.rejection_reason && <p className="editorial-rejection">Administrator feedback: {latest.rejection_reason}</p>}
            {latest.state === "submitted" && <p className="editorial-subtle">Verification {latest.approval_state ? "approved" : "pending"}</p>}
            {history.length > 0 && <details className="editorial-history">
              <summary>Revision history ({history.length})</summary>
              <ul>
                {history.map((revision) => <li key={revision.id}>
                  <Link className="text-link" href={`/admin/content/revisions/${revision.id}`}>Revision {revision.revision_number}</Link>
                  {` · ${STATE_LABEL[revision.state]} · `}<time dateTime={revision.updated_at}>{revisionDate.format(new Date(revision.updated_at))}</time>
                </li>)}
              </ul>
            </details>}
          </div>
          <Link className="text-link" href={`/admin/content/revisions/${latest.id}`}>{latest.state === "submitted" && staff.role === "admin" ? "Review revision" : "Open revision"}<span aria-hidden="true"> →</span></Link>
        </li>;
      })}
    </ul>
    <p className="editorial-subtle">Only the approved public snapshot appears on the website. Draft and submitted content stays private.</p>
  </section>;
}
