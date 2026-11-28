import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AchievementEditorForm } from "@/components/admin/achievement-editor-form";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listAchievementPhotos, readPublishedAchievementForAdmin } from "@/lib/data/admin/achievements";
import type { AchievementPayload } from "@/lib/domain/achievements";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New achievement revision", robots: { index: false, follow: false } };
const blank: AchievementPayload = { kind: "achievement", schema_version: 1, title: "", slug: "", subject_type: "association", approved_subject_name: null, event_name: "", date_precision: "year_only", event_date: null, event_year: new Date().getFullYear(), venue: null, category: "", result: "", description: null, media_id: null };
export default async function NewAchievementPage({ searchParams }: { searchParams: Promise<{ entityId?: string; result?: string }> }) {
  await requireStaffCapability("content:draft"); const params = await searchParams;
  let base: Awaited<ReturnType<typeof readPublishedAchievementForAdmin>> = null;
  if (params.entityId) {
    if (!/^[0-9a-f-]{36}$/i.test(params.entityId)) notFound();
    try { base = await readPublishedAchievementForAdmin(params.entityId); } catch { base = null; }
    if (!base) return <section className="editorial-page"><h1>Published achievement unavailable</h1><p className="form-message" data-kind="error" role="alert">The published record could not be loaded. No revision was created.</p><Link href="/admin/achievements">Return to achievements</Link></section>;
  }
  const photos = await listAchievementPhotos();
  return <section className="editorial-page"><p className="eyebrow">Private revision</p><h1>{base ? "Revise published achievement" : "New achievement draft"}</h1><p className="intro-copy">Enter verified information approved for public display. Saving creates a private revision.</p>{params.result && <p className="form-message" role="status">Operation result: {params.result}.</p>}<AchievementEditorForm photos={photos} entityId={base?.entityId} publicVersion={base?.publicVersion} payload={base?.payload ?? blank} /><p><Link className="text-link" href="/admin/achievements">Cancel and return</Link></p></section>;
}
