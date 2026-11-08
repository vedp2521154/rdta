import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listAchievementRevisions } from "@/lib/data/admin/achievements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Achievements administration", robots: { index: false, follow: false } };
export default async function AdminAchievementsPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { staff } = await requireStaffCapability("content:draft"); const params = await searchParams;
  let rows: Awaited<ReturnType<typeof listAchievementRevisions>> = []; let unavailable = false;
  try { rows = await listAchievementRevisions(); } catch { unavailable = true; }
  return <section className="editorial-page"><p className="eyebrow">Verified results</p><h1>Achievements</h1><p className="intro-copy">Prepare association, team and individual results as private revisions. Results become public only after evidence and any required name permission are approved.</p>
    <div className="action-row editorial-actions"><Link className="button-primary" href="/admin/achievements/new">Create achievement draft</Link><Link className="button-secondary" href="/achievements">View public achievements</Link></div>
    {params.result && <p className="form-message" role="status">Operation result: {params.result}.</p>}
    {unavailable && <p className="form-message" data-kind="error" role="alert">Private achievement revisions are unavailable. Try again later.</p>}
    {!unavailable && rows.length === 0 && <p className="editorial-empty">No achievement revisions exist. No results will be presented as facts until the association supplies evidence and completes review.</p>}
    <ul className="editorial-list" aria-label="Achievement revisions">{rows.map((row) => <li key={row.id}><div><strong>{row.title || "Untitled achievement"}</strong><p>{row.state} · revision {row.revision_number} · updated <time dateTime={row.updated_at}>{new Date(row.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</time></p>{row.rejection_reason && <p className="editorial-rejection">Administrator feedback: {row.rejection_reason}</p>}</div><Link className="text-link" href={`/admin/achievements/revisions/${row.id}`}>{row.state === "submitted" && staff.role === "admin" ? "Review" : "Open"}<span aria-hidden="true"> →</span></Link></li>)}</ul>
    <p className="editorial-subtle">The public snapshot contains only approved display fields. Evidence and permission records remain in the private schema.</p>
  </section>;
}
