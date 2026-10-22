import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmedActionForm } from "@/components/admin/confirmed-action-form";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listAdminClubs } from "@/lib/data/admin/site-administration";
import { changeClubVisibilityAction } from "@/lib/data/admin/club-revision-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Club administration", robots: { index: false, follow: false } };

const resultText: Record<string, string> = {
  saved: "Club action recorded.", archived: "Club archived. Its approved historical detail remains available.",
  unarchived: "Club returned to ordinary public listings.", unpublished: "Club unpublished; its public detail is no longer available.",
  conflict: "This club changed in another session. Reload the list before acting.",
  "refresh-pending": "The database change succeeded, but public page refresh did not. Retry by opening a public page.",
  unavailable: "Club administration is unavailable. Try again later.", failed: "The action was not completed. Reload and review the current state.", invalid: "The requested action was invalid.",
};

function status(text: string | null | undefined) {
  return text ? text.replaceAll("_", " ") : "not recorded";
}

export default async function AdminClubsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; result?: string }> }) {
  const [{ staff }, params] = await Promise.all([requireStaffCapability("content:draft"), searchParams]);
  const query = (params.q ?? "").trim().slice(0, 100);
  const requestedPage = /^\d+$/.test(params.page ?? "") ? Math.max(1, Math.min(Number(params.page), 100000)) : 1;
  let result: Awaited<ReturnType<typeof listAdminClubs>> | null = null;
  let unavailable = false;
  try { result = await listAdminClubs(query, requestedPage); } catch { unavailable = true; }
  const pageCount = result ? Math.max(1, Math.ceil(result.totalCount / result.pageSize)) : 1;
  const currentPage = result?.page ?? requestedPage;
  return <section className="editorial-page" aria-labelledby="clubs-admin-title">
    <p className="eyebrow">Staff content</p><h1 id="clubs-admin-title">Club administration</h1>
    <p className="intro-copy">Manage each record&apos;s publication, training state, archive state, open revision, and factual verification separately.</p>
    <div className="action-row editorial-actions"><Link className="button-primary" href="/admin/content/clubs/new">Create club</Link><Link className="button-secondary" href="/admin/content">Editorial workflow</Link></div>
    {params.result && resultText[params.result] && <p className="form-message" data-kind={params.result === "saved" || params.result === "archived" || params.result === "unarchived" || params.result === "unpublished" ? "success" : "error"} role={params.result === "conflict" || params.result === "failed" ? "alert" : "status"}>{resultText[params.result]}</p>}
    <form method="get" action="/admin/clubs" className="editorial-source-picker">
      <label className="form-field"><span>Search club name or locality</span><input className="form-control" maxLength={100} name="q" type="search" defaultValue={query} /></label>
      <button className="button-secondary" type="submit">Search clubs</button>
    </form>
    {unavailable ? <p className="form-message" data-kind="error" role="alert">The protected club list could not be loaded. The database may be unavailable.</p> : null}
    {!unavailable && result?.items.length === 0 ? <p className="editorial-empty">No club records match this search.</p> : null}
    {result && result.items.length > 0 && <>
      <p className="editorial-subtle">{result.totalCount} record{result.totalCount === 1 ? "" : "s"} · page {currentPage} of {pageCount}</p>
      <ul className="editorial-list admin-club-list" aria-label="Club records">
        {result.items.map((club) => <li key={club.entity_id}>
          <div className="admin-club-main">
            <h2>{club.name}</h2><p>{club.locality ?? "Locality not selected"} · {club.slug ?? "No approved public URL"}</p>
            <div className="admin-club-states" aria-label="Club record states">
              <span>Visibility: {status(club.publication_state)}</span><span>Training: {status(club.club_state)}</span><span>Archive: {club.is_archived ? "archived" : "ordinary listing"}</span>
            </div>
            <p>Verification date: {club.last_verified_on ?? "not recorded"}{club.verification_overdue ? <strong className="admin-overdue"> · overdue for more than 90 days</strong> : null}</p>
            {club.open_revision_id ? <p>Open revision: {status(club.open_revision_state)} · <Link className="text-link" href={`/admin/content/revisions/${club.open_revision_id}`}>{club.open_revision_state === "submitted" && staff.role === "admin" ? "Review" : "Open draft"}</Link> · <Link className="text-link" href={`/admin/content/preview/${club.open_revision_id}`}>Private preview</Link></p> : <p>No open revision.</p>}
          </div>
          <div className="admin-club-actions">
            {club.publication_state === "published" && club.slug ? <Link className="text-link" href={`/clubs/${club.slug}`}>Approved public detail</Link> : null}
            {club.open_revision_id ? null : <Link className="text-link" href={`/admin/content/clubs/new?from=${club.entity_id}`}>Edit in new revision</Link>}
            {staff.role === "admin" && club.publication_state === "published" && !club.is_archived && <>
              <ConfirmedActionForm action={changeClubVisibilityAction} fields={{ entityId: club.entity_id, publicVersion: club.public_version, operation: "unpublish" }} confirmMessage="Unpublish this club? Visitors will receive a not-found response until it is approved and published again.">Unpublish club</ConfirmedActionForm>
              <ConfirmedActionForm action={changeClubVisibilityAction} fields={{ entityId: club.entity_id, publicVersion: club.public_version, operation: "archive" }} confirmMessage="Archive this club? It will leave the directory and homepage, while the approved historical detail remains available.">Archive club</ConfirmedActionForm>
            </>}
            {staff.role === "admin" && club.is_archived && club.publication_state === "published" && <ConfirmedActionForm action={changeClubVisibilityAction} fields={{ entityId: club.entity_id, publicVersion: club.public_version, operation: "unarchive" }} confirmMessage="Unarchive this club? Its approved active records will return to ordinary directory listings.">Unarchive club</ConfirmedActionForm>}
          </div>
        </li>)}
      </ul>
      <nav aria-label="Club management pages" className="admin-pagination">
        {currentPage > 1 && <Link className="button-secondary" href={`/admin/clubs?${new URLSearchParams({ q: query, page: String(currentPage - 1) })}`}>Previous page</Link>}
        {currentPage < pageCount && <Link className="button-secondary" href={`/admin/clubs?${new URLSearchParams({ q: query, page: String(currentPage + 1) })}`}>Next page</Link>}
      </nav>
    </>}
    <p className="editorial-subtle">Training state changes are reviewed club revisions. Administrative visibility actions are audited database operations; no permanent-delete action is provided.</p>
  </section>;
}
