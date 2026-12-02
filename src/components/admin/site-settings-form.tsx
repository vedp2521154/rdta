"use client";

import { useEffect, useState } from "react";
import { SiteContentSchema, validateSiteContent, type SiteContent } from "@/lib/domain/site-settings";
import { saveSiteSettingsDraftAction, submitSiteSettingsDraftAction } from "@/lib/data/admin/club-revision-actions";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";

const fields = [
  ["association_name", "Official association name", 180],
  ["home_hero_title", "Homepage headline (optional)", 100],
  ["home_hero_description", "Homepage introduction (optional)", 360],
  ["mission", "Mission", 3000], ["about", "About text", 6000],
  ["founder_name", "Founder name", 160], ["founder_role", "Founder role", 160],
  ["founder_vision", "Future vision for Taekwondo", 1600],
  ["history", "Verified history", 6000], ["affiliation_wording", "Verified affiliation wording", 2000],
  ["public_contact", "Additional public contact details", 240], ["public_address", "Approved public address", 500],
  ["privacy_text", "Privacy text", 12000], ["privacy_version", "Privacy version", 40],
] as const;

const founderDefaults = {
  founder_name: "Mithlesh Kumar Singh",
  founder_role: "Founder & Secretary",
  founder_vision: "RDTA’s vision is to help Taekwondo grow across Ranchi and Jharkhand by creating more opportunities for young people to learn, train and compete.",
} as const;

function defaultFieldValue(key: typeof fields[number][0], current: string | null) {
  if (current) return current;
  if (key === "founder_name" || key === "founder_role" || key === "founder_vision") return founderDefaults[key];
  return "";
}

export function SiteSettingsForm({ revisionId, revisionVersion, publicVersion, content, assets }: {
  revisionId: string; revisionVersion: number; publicVersion: number; content: SiteContent;
  assets: { id: string; title: string; category: string }[];
}) {
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const click = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      if (!window.confirm("You have unsaved site settings. Leave without saving?")) { event.preventDefault(); event.stopPropagation(); }
      else setDirty(false);
    };
    window.addEventListener("beforeunload", beforeUnload); document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", click, true); };
  }, [dirty]);

  function check(event: React.FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const strict = submitter instanceof HTMLButtonElement && submitter.value === "submit";
    const form = new FormData(event.currentTarget);
    const socialLinks = Object.fromEntries(["website", "facebook", "instagram", "youtube"].map((name) => [`${name}`, String(form.get(`social_${name}`) ?? "")]));
    const parsed = SiteContentSchema.safeParse({
      ...Object.fromEntries(fields.map(([key]) => [key, form.get(key)])),
      phone_e164: String(form.get("phone_e164") ?? "").trim().replace(/[\s().-]/g, ""),
      whatsapp_e164: String(form.get("whatsapp_e164") ?? "").trim().replace(/[\s().-]/g, ""),
      public_phone_numbers: String(form.get("public_phone_numbers") ?? "").split(/[\s,]+/).map((value) => value.trim().replace(/[().-]/g, "")).filter(Boolean),
      directions_url: form.get("directions_url"),
      public_email: form.get("public_email"), privacy_contact: form.get("privacy_contact"), social_links: socialLinks,
      brand_references: { logo_asset_id: form.get("logo_asset_id") },
    });
    const validation = parsed.success && strict ? validateSiteContent(parsed.data, true) : parsed;
    if (!validation.success) {
      event.preventDefault();
      const next: Record<string, string> = {};
      for (const issue of validation.error.issues) next[String(issue.path[0] ?? "form")] ??= issue.message;
      setErrors(next);
      const first = Object.keys(next)[0];
      document.getElementById(first === "social_links" ? "settings-social_links-website" : `settings-${first}`)?.focus();
      return;
    }
    setErrors({}); setDirty(false);
  }

  const error = (key: string) => errors[key] ? <small className="field-error" id={`settings-${key}-error`}>{errors[key]}</small> : null;
  const attributes = (key: string) => errors[key] ? { id: `settings-${key}`, "aria-invalid": true as const, "aria-describedby": `settings-${key}-error` } : { id: `settings-${key}` };
  return <form action={saveSiteSettingsDraftAction} className="form-stack editorial-form settings-form" onChange={() => setDirty(true)} onSubmit={check}>
    <input name="revisionId" type="hidden" value={revisionId} /><input name="revisionVersion" type="hidden" value={revisionVersion} /><input name="publicVersion" type="hidden" value={publicVersion} />
    <p className="editorial-subtle">These values remain private until the administrator publishes the submitted revision. Enter only approved facts. Homepage copy is optional; leave it blank to use the standard copy. Rich content is plain text with paragraphs; HTML is not accepted.</p>
    {fields.map(([key, label, max]) => <label className="form-field" key={key}><span>{label}{key === "association_name" || key === "privacy_version" ? <strong> Required for publication</strong> : null}</span>{key === "mission" || key === "about" || key === "founder_vision" || key === "history" || key === "affiliation_wording" || key === "privacy_text" || key === "home_hero_description" ? <textarea className="form-control" maxLength={max} name={key} rows={key === "privacy_text" ? 8 : 4} defaultValue={defaultFieldValue(key, content[key])} {...attributes(key)} /> : <input className="form-control" maxLength={max} name={key} defaultValue={defaultFieldValue(key, content[key])} {...attributes(key)} />}{error(key)}</label>)}
    <div className="editorial-field-grid">
      <label className="form-field"><span>Public phone</span><input className="form-control" inputMode="tel" maxLength={24} name="phone_e164" defaultValue={content.phone_e164 ?? ""} {...attributes("phone_e164")} />{error("phone_e164")}</label>
      <label className="form-field"><span>Public WhatsApp</span><input className="form-control" inputMode="tel" maxLength={24} name="whatsapp_e164" defaultValue={content.whatsapp_e164 ?? ""} {...attributes("whatsapp_e164")} />{error("whatsapp_e164")}</label>
      <label className="form-field"><span>Public email</span><input className="form-control" type="email" maxLength={254} name="public_email" defaultValue={content.public_email ?? ""} {...attributes("public_email")} />{error("public_email")}</label>
      <label className="form-field"><span>Privacy and correction email</span><input className="form-control" type="email" maxLength={254} name="privacy_contact" defaultValue={content.privacy_contact ?? ""} {...attributes("privacy_contact")} />{error("privacy_contact")}</label>
      <label className="form-field"><span>Additional public phone numbers</span><textarea className="form-control" inputMode="tel" maxLength={140} name="public_phone_numbers" rows={3} defaultValue={content.public_phone_numbers.join("\n")} {...attributes("public_phone_numbers")} /><small>Enter one international number per line, including the country code. Use the WhatsApp field for the confirmed messaging number.</small>{error("public_phone_numbers")}</label>
    </div>
    <label className="form-field"><span>Association directions link</span><input className="form-control" type="url" maxLength={2048} name="directions_url" defaultValue={content.directions_url ?? ""} {...attributes("directions_url")} /><small>This is only a directions link. It does not confirm a street address.</small>{error("directions_url")}</label>
    <fieldset className="form-field"><legend>Approved social and website links</legend><div className="editorial-field-grid">{(["website", "facebook", "instagram", "youtube"] as const).map((name) => <label className="form-field" key={name}><span>{name[0].toUpperCase() + name.slice(1)}</span><input id={`settings-social_links-${name}`} aria-invalid={errors.social_links ? true : undefined} aria-describedby={errors.social_links ? "settings-social_links-error" : undefined} className="form-control" type="url" maxLength={2048} name={`social_${name}`} defaultValue={content.social_links[name] ?? ""} /></label>)}</div>{error("social_links")}<small>Use public HTTPS links. Social links are limited to the supported service destinations.</small></fieldset>
    <label className="form-field"><span>Approved public logo (optional)</span><select className="form-control" name="logo_asset_id" defaultValue={content.brand_references.logo_asset_id ?? ""}><option value="">Show the association name only</option>{content.brand_references.logo_asset_id && !assets.some(asset => asset.id === content.brand_references.logo_asset_id) && <option value={content.brand_references.logo_asset_id}>Current logo unavailable</option>}{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.title} · {asset.category}</option>)}</select><small>Choose a published Gallery image approved for the public header and footer.</small></label>
    <p className="editorial-subtle">Deployment secrets, credentials, domain setup, and arbitrary runtime configuration are not editable here.</p>
    <div className="action-row editorial-form-actions"><PendingSubmitButton className="button-secondary" pendingLabel="Saving…">Save draft</PendingSubmitButton><PendingSubmitButton value="submit" className="button-primary" pendingLabel="Saving and submitting…" formAction={submitSiteSettingsDraftAction}>Save and submit settings</PendingSubmitButton></div>
  </form>;
}
