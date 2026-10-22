import type { Metadata } from "next";
import Link from "next/link";
import { ClubRevisionForm } from "@/components/admin/club-revision-form";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getPublishedClubForRevision, listApprovedClubMedia, listEnabledLocalities, listPublishedClubChoices } from "@/lib/data/admin/club-revisions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create club draft", robots: { index: false, follow: false } };

export default async function NewClubDraftPage({ searchParams }: { searchParams: Promise<{ from?: string; result?: string }> }) {
  const { staff } = await requireStaffCapability("content:draft");
  const params = await searchParams;
  let localities: Awaited<ReturnType<typeof listEnabledLocalities>> = [];
  let choices: Awaited<ReturnType<typeof listPublishedClubChoices>> = [];
  let approvedMedia: Awaited<ReturnType<typeof listApprovedClubMedia>> = [];
  let unavailable = false;
  try { [localities, choices, approvedMedia] = await Promise.all([listEnabledLocalities(), listPublishedClubChoices(), listApprovedClubMedia()]); } catch { unavailable = true; }
  const selected = params.from && choices.some((club) => club.id === params.from) ? await getPublishedClubForRevision(params.from) : null;
  return <section className="editorial-page" aria-labelledby="new-club-title">
    <p className="eyebrow">Private club content</p><h1 id="new-club-title">Create a club draft</h1>
    <p className="intro-copy">Start a new private club record or create a revision from a published club. Saving does not change the public website.</p>
    <p className="editorial-back"><Link href="/admin/content">← Editorial workflow</Link></p>
    {params.result === "conflict" && <p className="form-message" data-kind="error" role="alert">That published club changed. Reload the current record before starting a revision.</p>}
    {unavailable ? <p className="form-message" data-kind="error" role="alert">Enabled localities or published clubs could not be loaded. The database may be unavailable.</p> : null}
    {!unavailable && choices.length > 0 && <form action="/admin/content/clubs/new" className="editorial-source-picker" method="get">
      <label className="form-field"><span>Start from a published club (optional)</span><select className="form-control" defaultValue={params.from ?? ""} name="from"><option value="">Create a new club record</option>{choices.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></label>
      <button className="button-secondary" type="submit">Load selected club</button>
    </form>}
    {params.result === "invalid" && <p className="form-message" data-kind="error" role="alert">Check required publication fields, contact formats, approved map link, weekday schedule ranges and verification date.</p>}
    {params.result === "unavailable" && <p className="form-message" data-kind="error" role="alert">The database did not create a draft. Try again later.</p>}
    {params.result === "failed" && <p className="form-message" data-kind="error" role="alert">An open revision already exists or this request could not be completed. Open that revision from Club administration.</p>}
    {!unavailable && <ClubRevisionForm entityId={selected?.id} publicVersion={selected?.public_version} payload={selected?.payload} localities={localities} approvedMedia={approvedMedia} isAdmin={staff.role === "admin"} result={params.result === "conflict" ? "conflict" : undefined} />}
    {localities.length === 0 && !unavailable && <p className="editorial-subtle">No enabled localities are available. {staff.role === "admin" ? <Link href="/admin/localities">Add the standardized locality</Link> : "Ask an administrator to add the verified locality before submitting a club."}</p>}
  </section>;
}
