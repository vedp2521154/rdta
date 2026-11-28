import type { Metadata } from "next";
import Link from "next/link";
import { EditorialRevisionList } from "@/components/admin/editorial-revision-list";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listActivityRevisions } from "@/lib/data/admin/activities";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Events administration", robots: { index:false, follow:false } };
export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { staff } = await requireStaffCapability("content:draft"); const params = await searchParams;
  let rows: Awaited<ReturnType<typeof listActivityRevisions>> = []; let unavailable = false;
  try { rows = await listActivityRevisions("event"); } catch { unavailable = true; }
  return <section className="editorial-page"><p className="eyebrow">Activity content</p><h1>Events</h1><p className="intro-copy">Draft event details privately, submit them for review, and publish only after an administrator approves them.</p>
    <div className="action-row editorial-actions"><Link className="button-primary" href="/admin/events/new">Create event draft</Link><Link className="button-secondary" href="/events">View public events</Link></div>
    {params.result && <p className="form-message" role="status" data-kind={params.result === "archive" || params.result === "unarchive" ? "success" : "warning"}>Operation result: {params.result}.</p>}
    {unavailable ? <p className="form-message" data-kind="error" role="alert">Private event revisions are unavailable. Try again later.</p> : null}
    {!unavailable && !rows.length ? <p className="editorial-empty">No event revisions have been created. Production events remain unpublished until approved information is supplied.</p> : null}
    <EditorialRevisionList rows={rows} label="Event revisions" basePath="/admin/events/revisions" untitled="Untitled event" canReview={staff.role === "admin"} />
    <p className="editorial-subtle">Only approved public snapshots are readable by visitors. Submitted and draft revisions are private.</p>
  </section>;
}
