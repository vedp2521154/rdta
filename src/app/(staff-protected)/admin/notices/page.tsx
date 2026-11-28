import type { Metadata } from "next";
import Link from "next/link";
import { EditorialRevisionList } from "@/components/admin/editorial-revision-list";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listActivityRevisions } from "@/lib/data/admin/activities";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title:"Notices administration", robots:{index:false,follow:false} };
export default async function AdminNoticesPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const {staff}=await requireStaffCapability("content:draft"); const params=await searchParams; let rows:Awaited<ReturnType<typeof listActivityRevisions>>=[]; let unavailable=false;
  try { rows=await listActivityRevisions("notice"); } catch { unavailable=true; }
  return <section className="editorial-page"><p className="eyebrow">Activity content</p><h1>Notices</h1><p className="intro-copy">Prepare current notices and archive periods. Response deadlines remain separate from visibility expiry.</p><div className="action-row editorial-actions"><Link className="button-primary" href="/admin/notices/new">Create notice draft</Link><Link className="button-secondary" href="/notices">View public notices</Link></div>
    {params.result && <p className="form-message" role="status" data-kind="success">Operation result: {params.result}.</p>}
    {unavailable && <p className="form-message" data-kind="error" role="alert">Private notice revisions are unavailable. Try again later.</p>}
    {!unavailable&&!rows.length&&<p className="editorial-empty">No notice revisions have been created. Production notices remain unpublished until approved information is supplied.</p>}
    <EditorialRevisionList rows={rows} label="Notice revisions" basePath="/admin/notices/revisions" untitled="Untitled notice" canReview={staff.role === "admin"} />
  </section>;
}
