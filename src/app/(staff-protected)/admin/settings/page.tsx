import type { Metadata } from "next";
import Link from "next/link";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { AssociationLogo } from "@/components/ui/association-logo";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getSiteSettingsState, listApprovedBrandAssets } from "@/lib/data/admin/site-administration";
import { createSiteSettingsDraftAction, publishSiteSettingsAction, reopenSiteSettingsAction } from "@/lib/data/admin/club-revision-actions";
import { getPublicLogoSource } from "@/lib/data/public/media";
import type { SiteContent } from "@/lib/domain/site-settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Official site settings", robots: { index: false, follow: false } };

const messages: Record<string, string> = {
  created: "Private site-settings draft opened. Existing open drafts are reused.", saved: "Private settings draft saved.", submitted: "Settings revision submitted.", published: "Settings revision published and the affected public pages were refreshed.",
  reopened: "Settings draft reopened.", "refresh-pending": "Settings published, but public refresh is pending.", conflict: "Settings changed in another session. Reload before editing or publishing.",
  invalid: "Check the marked fields. Publication requires the approved association name, privacy version, and at least one approved public contact.",
  unavailable: "Settings administration is unavailable.", failed: "The settings action failed. No publication success was recorded.",
};

const sections: [keyof SiteContent, string][] = [
  ["association_name", "Official association name"], ["home_hero_title", "Homepage headline"], ["home_hero_description", "Homepage introduction"],
  ["mission", "Mission"], ["about", "About"], ["history", "Verified history"],
  ["affiliation_wording", "Verified affiliation wording"], ["public_contact", "Additional contact"], ["phone_e164", "Phone"],
  ["whatsapp_e164", "WhatsApp"], ["public_email", "Email"], ["public_address", "Public address"],
  ["public_phone_numbers", "Additional public phone numbers"], ["directions_url", "Association directions"],
  ["privacy_contact", "Privacy/correction contact"], ["privacy_text", "Privacy text"], ["privacy_version", "Privacy version"],
];

async function ReadonlySettings({ content, title }: { content: SiteContent; title: string }) {
  const values = sections.filter(([key]) => Boolean(content[key]));
  const social = Object.entries(content.social_links).filter(([, url]) => Boolean(url));
  const logo = await getPublicLogoSource(content.brand_references.logo_asset_id);
  return <section className="settings-preview" aria-label={title}><h2>{title}</h2>
    {values.length ? <dl>{values.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{String(content[key])}</dd></div>)}</dl> : <p>No optional public content has been supplied.</p>}
    {social.length > 0 && <><h3>Approved links</h3><ul>{social.map(([label, url]) => <li key={label}><a href={url ?? undefined} rel="noreferrer" target="_blank">{label}</a></li>)}</ul></>}
    {logo && <AssociationLogo src={logo} alt="Selected association logo" />}
    {logo === null && <p>The selected logo is unavailable. The public site displays the association name.</p>}
  </section>;
}

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ result?: string; preview?: string }> }) {
  await requireStaffCapability("settings:manage");
  const params = await searchParams;
  let settings: Awaited<ReturnType<typeof getSiteSettingsState>> | null = null;
  let assets: Awaited<ReturnType<typeof listApprovedBrandAssets>> = [];
  try { [settings, assets] = await Promise.all([getSiteSettingsState(), listApprovedBrandAssets()]); } catch { /* show no editable action if data could not be checked */ }
  const revision = settings?.revision ?? null;
  const preview = params.preview === "1";
  return <section className="editorial-page" aria-labelledby="settings-title">
    <p className="eyebrow">Administrator settings</p><h1 id="settings-title">Official website content</h1>
    <p className="intro-copy">Edit the existing approved site-content record. A saved draft never changes public pages; publication records the acting administrator and decision.</p>
    <p className="editorial-back"><Link href="/admin">← Dashboard</Link></p>
    {params.result && messages[params.result] && <p className="form-message" data-kind={params.result === "created" || params.result === "saved" || params.result === "submitted" || params.result === "published" || params.result === "reopened" ? "success" : "error"} role={params.result === "invalid" || params.result === "failed" || params.result === "conflict" ? "alert" : "status"}>{messages[params.result]}</p>}
    {!settings ? <p className="form-message" data-kind="error" role="alert">Private settings could not be loaded. No settings editor is available until the protected data read succeeds.</p> : <>
      <p className="editorial-subtle">Live public version: {settings.publicVersion}. {revision ? `Open revision ${revision.revision_number} · ${revision.state} · revision version ${revision.revision_version}.` : "There is no open settings revision."}</p>
      {settings.liveContent && <ReadonlySettings content={settings.liveContent} title="Current approved public settings" />}
      {revision?.state === "draft" && <div className="settings-revision-actions"><Link className="button-secondary" href="/admin/settings?preview=1">Preview saved draft</Link></div>}
      {revision?.state === "draft" && preview && <ReadonlySettings content={revision.content} title="Private draft preview · not public" />}
      {revision?.state === "draft" && <SiteSettingsForm revisionId={revision.id} revisionVersion={revision.revision_version} publicVersion={revision.base_public_version} content={revision.content} assets={assets} />}
      {revision?.state === "submitted" && <><div className="settings-revision-actions"><Link className="button-secondary" href="/admin/settings?preview=1">Preview submitted settings</Link></div>{preview && <ReadonlySettings content={revision.content} title="Submitted revision preview · still private" />}
        <div className="editorial-review"><h2>Administrator publication decision</h2><p>This milestone permits an administrator to review and approve their own settings changes. The database stores the actual actor, revision, timestamp, and audit decision.</p>
          <div className="editorial-decision-grid"><form action={publishSiteSettingsAction} className="form-stack"><input name="revisionId" type="hidden" value={revision.id} /><input name="revisionVersion" type="hidden" value={revision.revision_version} /><input name="publicVersion" type="hidden" value={revision.base_public_version} /><p>Publishing changes the association identity and contact details shown on approved public pages. Review the preview first.</p><PendingSubmitButton className="button-primary" pendingLabel="Publishing settings…">Publish settings</PendingSubmitButton></form>
            <form action={reopenSiteSettingsAction} className="form-stack"><input name="revisionId" type="hidden" value={revision.id} /><input name="revisionVersion" type="hidden" value={revision.revision_version} /><p>Reopen to revise before publishing. The live public settings stay unchanged.</p><PendingSubmitButton className="button-secondary" pendingLabel="Reopening…">Reopen draft</PendingSubmitButton></form></div>
        </div></>}
      {!revision && <form action={createSiteSettingsDraftAction} className="form-stack"><p>Start a private revision based on the current published content. When no approved record exists, the draft starts blank.</p><button className="button-primary" type="submit">Create settings draft</button></form>}
    </>}
    <p className="editorial-subtle">This editor accepts bounded plain text and approved external links only. It excludes deployment secrets, credentials, domain configuration and arbitrary runtime settings.</p>
  </section>;
}
