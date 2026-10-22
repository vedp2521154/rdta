import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listAdminLocalities } from "@/lib/data/admin/site-administration";
import { saveLocalityAction } from "@/lib/data/admin/club-revision-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Locality settings", robots: { index: false, follow: false } };

const resultMessages: Record<string, string> = {
  saved: "Locality change saved and audited.", duplicate: "That normalized locality label or slug already exists.",
  conflict: "This locality was changed in another session. Reload before editing it again.",
  unavailable: "Locality administration is unavailable.", failed: "The locality change was rejected. Referenced localities cannot be disabled.",
  invalid: "Provide a valid locality label and state.",
};

export default async function AdminLocalitiesPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; result?: string }> }) {
  await requireStaffCapability("settings:manage");
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const page = /^\d+$/.test(params.page ?? "") ? Math.max(1, Math.min(Number(params.page), 100000)) : 1;
  let data: Awaited<ReturnType<typeof listAdminLocalities>> | null = null;
  try { data = await listAdminLocalities(query, page); } catch { /* show a protected unavailable state */ }
  const pages = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : 1;
  return <section className="editorial-page" aria-labelledby="localities-title">
    <p className="eyebrow">Administrator settings</p><h1 id="localities-title">Standard localities</h1>
    <p className="intro-copy">Keep one spelling for each public locality filter. Labels used by clubs retain their slug; referenced localities cannot be disabled.</p>
    <p className="editorial-back"><Link href="/admin">← Dashboard</Link></p>
    {params.result && resultMessages[params.result] && <p className="form-message" data-kind={params.result === "saved" ? "success" : "error"} role={params.result === "failed" || params.result === "invalid" ? "alert" : "status"}>{resultMessages[params.result]}</p>}
    <form action={saveLocalityAction} className="form-stack editorial-form locality-create-form"><h2>Add locality</h2><input name="id" type="hidden" value="" /><input name="updatedAt" type="hidden" value="" /><label className="form-field"><span>Standard label</span><input className="form-control" maxLength={120} minLength={2} name="label" required /></label><input name="enabled" type="hidden" value="true" /><p className="editorial-subtle">The system creates a normalized unique slug from this approved label.</p><button className="button-primary" type="submit">Add enabled locality</button></form>
    <form className="editorial-source-picker" action="/admin/localities" method="get"><label className="form-field"><span>Search locality label</span><input className="form-control" type="search" maxLength={100} name="q" defaultValue={query} /></label><button className="button-secondary" type="submit">Search</button></form>
    {!data ? <p className="form-message" data-kind="error" role="alert">The protected locality list could not be loaded. Check the database connection.</p> : data.items.length === 0 ? <p className="editorial-empty">No locality labels match this search.</p> : <>
      <p className="editorial-subtle">{data.totalCount} locality labels · page {data.page} of {pages}</p>
      <ul className="editorial-list locality-list">{data.items.map((locality) => <li key={locality.id}>
        <div><strong>{locality.label}</strong><p>Slug: {locality.slug} · Referenced by {locality.club_count} club record{locality.club_count === 1 ? "" : "s"}</p></div>
        <form action={saveLocalityAction} className="locality-edit-form"><input name="id" type="hidden" value={locality.id} /><input name="updatedAt" type="hidden" value={locality.updated_at} /><label className="form-field"><span>Edit label</span><input className="form-control" maxLength={120} minLength={2} name="label" required defaultValue={locality.label} /></label><label className="form-field"><span>Filter status</span><select className="form-control" name="enabled" defaultValue={String(locality.enabled)}><option value="true">Enabled</option><option value="false" disabled={locality.club_count > 0}>Disabled</option></select>{locality.club_count > 0 && <small>Cannot disable while a club references this locality.</small>}</label><button className="button-secondary" type="submit">Save locality</button></form>
      </li>)}</ul>
      <nav aria-label="Locality pages" className="admin-pagination">{data.page > 1 && <Link className="button-secondary" href={`/admin/localities?${new URLSearchParams({ q: query, page: String(data.page - 1) })}`}>Previous</Link>}{data.page < pages && <Link className="button-secondary" href={`/admin/localities?${new URLSearchParams({ q: query, page: String(data.page + 1) })}`}>Next</Link>}</nav>
    </>}
  </section>;
}
