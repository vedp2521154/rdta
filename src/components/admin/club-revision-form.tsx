"use client";

import { useEffect, useState } from "react";
import type { ClubRevisionPayload } from "@/lib/domain/club-revisions";
import { validateClubPayload } from "@/lib/domain/club-revisions";
import { createClubDraftAction, saveClubDraftAction, submitClubDraftAction } from "@/lib/data/admin/club-revision-actions";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";

type Locality = { id: string; label: string };
type ApprovedMedia = { id: string; title: string; category: string };
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

function slugFromName(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100).replace(/-+$/g, "");
}

function scheduleText(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { days: {} as Record<string, string>, note: "" };
  const schedule = value as Record<string, unknown>;
  const days: Record<string, string> = {};
  for (const day of DAYS) {
    const items = schedule[day];
    if (!Array.isArray(items)) continue;
    days[day] = items.map((item) => {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return "";
      const record = item as Record<string, unknown>;
      return `${record.start_time ?? record.start ?? ""}-${record.end_time ?? record.end ?? ""}`;
    }).filter(Boolean).join(", ");
  }
  return { days, note: typeof schedule.note === "string" ? schedule.note : "" };
}

export function ClubRevisionForm({
  revisionId, revisionVersion, payload, factOwner, ownerRecorded = false, isAdmin = false, localities, approvedMedia = [], result, entityId, publicVersion,
}: {
  revisionId?: string; revisionVersion?: number; payload?: Partial<ClubRevisionPayload>;
  factOwner?: string | null; ownerRecorded?: boolean; isAdmin?: boolean; localities: Locality[];
  approvedMedia?: ApprovedMedia[]; result?: string; entityId?: string; publicVersion?: number;
}) {
  const schedule = scheduleText(payload?.schedule);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState(payload?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(payload?.slug));
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const click = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      if (!window.confirm("You have unsaved club changes. Leave without saving?")) { event.preventDefault(); event.stopPropagation(); }
      else setDirty(false);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", click, true); };
  }, [dirty]);

  function validateSubmit(event: React.FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (!(submitter instanceof HTMLButtonElement) || submitter.value !== "submit") return;
    const form = new FormData(event.currentTarget);
    const days: Record<string, unknown> = {};
    for (const day of DAYS) {
      const input = String(form.get(`schedule_${day}`) ?? "").trim();
      if (input) days[day] = input.split(",").map((slot) => slot.trim()).filter(Boolean);
    }
    const note = String(form.get("schedule_note") ?? "").trim();
    if (note) days.note = note;
    const phone = String(form.get("phone") ?? "").trim().replace(/[\s().-]/g, "");
    const whatsapp = String(form.get("whatsapp") ?? "").trim().replace(/[\s().-]/g, "");
    const checked = validateClubPayload({
      kind: "club", schema_version: 1, name: form.get("name"), slug: form.get("slug"), locality_id: form.get("localityId"),
      address: form.get("address"), phone_e164: phone, whatsapp_e164: whatsapp, email_public: form.get("email"),
      directions_url: form.get("directions"), description: form.get("description"), joining_instructions: form.get("joining"),
      schedule: Object.keys(days).length ? days : null, eligibility_text: form.get("eligibility"), coach_summary: form.get("coachSummary"),
      cover_media_id: form.get("coverMediaId"), club_state: form.get("clubState"), last_verified_on: form.get("verifiedOn"),
    }, true);
    if (!checked.success) {
      event.preventDefault();
      const next: Record<string, string> = {};
      for (const issue of checked.error.issues) {
        const key = String(issue.path[0] ?? "general");
        next[key] ??= issue.message;
      }
      setErrors(next);
      requestAnimationFrame(() => {
        const firstInput = document.getElementById(`club-${Object.keys(next)[0]}`);
        (firstInput ?? document.getElementById("club-submit-errors"))?.focus();
      });
      return;
    }
    setErrors({});
    setDirty(false);
  }

  const fieldError = (key: string) => errors[key] ? <small className="field-error" id={`club-${key}-error`}>{errors[key]}</small> : null;
  const hasError = (key: string) => errors[key] ? { "aria-invalid": true as const, "aria-describedby": `club-${key}-error` } : {};
  const action = revisionId ? saveClubDraftAction : createClubDraftAction;
  return <form action={action} className="form-stack editorial-form" onChange={() => setDirty(true)} onSubmit={validateSubmit}>
    <input name="revisionId" type="hidden" value={revisionId ?? ""} />
    <input name="revisionVersion" type="hidden" value={revisionVersion ?? ""} />
    <input name="entityId" type="hidden" value={entityId ?? ""} />
    <input name="publicVersion" type="hidden" value={publicVersion ?? ""} />
    {result && <p className="form-message" data-kind={result === "saved" || result === "submitted" || result === "created" ? "success" : "error"} role={result === "invalid" || result === "conflict" ? "alert" : "status"}>{result === "saved" ? "Draft saved." : result === "submitted" ? "Revision submitted for review." : result === "created" ? "Private draft created." : result === "conflict" ? "This revision changed in another session. Reload it before continuing." : result === "unavailable" ? "The editorial database is unavailable. Try again later." : "Some details need attention. Review the fields marked below."}</p>}
    <p className="editorial-subtle">{revisionId ? "Add the confirmed public details, then submit the draft. An active administrator checks the facts and permissions before publishing." : "Enter the club name to create a private draft. The URL fills in automatically. You can add the address, contact and training details later."}</p>
    {Object.keys(errors).length > 0 && <div id="club-submit-errors" className="form-message" data-kind="error" role="alert" tabIndex={-1}><p>Check these details before submitting:</p><ul>{Object.entries(errors).map(([field, message]) => <li key={field}>{message}</li>)}</ul></div>}
    <section className="club-form-basics" aria-labelledby="club-basics-title">
      <h2 id="club-basics-title">Club basics</h2>
      <label className="form-field"><span>Club name <strong>Required</strong></span><input id="club-name" className="form-control" autoComplete="organization" maxLength={160} name="name" required defaultValue={payload?.name ?? ""} {...hasError("name")} onInput={(event) => { if (!slugEdited) setSlug(slugFromName(event.currentTarget.value)); setDirty(true); }} /><small>Use the approved name. The URL slug fills from this name automatically.</small>{fieldError("name")}</label>
      <label className="form-field"><span>URL slug</span><input id="club-slug" className="form-control" autoCapitalize="none" maxLength={100} name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug} onChange={(event) => { setSlug(event.currentTarget.value); setSlugEdited(true); }} {...hasError("slug")} /><small>Generated from the name. You can edit it before publication; it locks after publication.</small>{fieldError("slug")}</label>
      <label className="form-field"><span>Standard locality <strong>Required for publication</strong></span><select id="club-locality_id" className="form-control" name="localityId" defaultValue={payload?.locality_id ?? ""} {...hasError("locality_id")}><option value="">Choose an enabled locality</option>{localities.map((locality) => <option key={locality.id} value={locality.id}>{locality.label}</option>)}</select>{fieldError("locality_id")}</label>
    </section>
    <details className="club-form-section" open={Boolean(result === "invalid" || payload?.address || payload?.phone_e164 || payload?.whatsapp_e164 || payload?.email_public || payload?.directions_url || errors.address || errors.phone_e164 || errors.whatsapp_e164 || errors.email_public || errors.directions_url)}>
      <summary><span>Location and contact</span><small>Address, public contact and map link</small></summary>
      <div className="form-stack">
    <label className="form-field"><span>Approved training address <strong>Required for publication</strong></span><textarea id="club-address" className="form-control" maxLength={500} name="address" rows={3} defaultValue={payload?.address ?? ""} {...hasError("address")} /><small>Enter a confirmed public training location, not an unapproved residential address.</small>{fieldError("address")}</label>
    <div className="editorial-field-grid">
      <label className="form-field"><span>Public phone <small>(one approved contact is required)</small></span><input id="club-phone_e164" className="form-control" autoComplete="tel" inputMode="tel" maxLength={24} name="phone" placeholder="+91 98765 43210" defaultValue={payload?.phone_e164 ?? ""} {...hasError("phone_e164")} />{fieldError("phone_e164")}</label>
      <label className="form-field"><span>WhatsApp number</span><input id="club-whatsapp_e164" className="form-control" inputMode="tel" maxLength={24} name="whatsapp" placeholder="+91 98765 43210" defaultValue={payload?.whatsapp_e164 ?? ""} {...hasError("whatsapp_e164")} />{fieldError("whatsapp_e164")}</label>
      <label className="form-field"><span>Public email</span><input id="club-email_public" className="form-control" autoComplete="email" maxLength={254} name="email" type="email" defaultValue={payload?.email_public ?? ""} {...hasError("email_public")} />{fieldError("email_public")}</label>
    </div>
    <label className="form-field"><span>Approved map directions URL</span><input id="club-directions_url" className="form-control" maxLength={2048} name="directions" type="url" defaultValue={payload?.directions_url ?? ""} {...hasError("directions_url")} /><small>Only approved secure map providers are accepted. Verify this destination against the training venue.</small>{fieldError("directions_url")}</label>
      </div>
    </details>
    <details className="club-form-section" open={Boolean(payload?.description || payload?.joining_instructions || payload?.schedule || payload?.eligibility_text || payload?.coach_summary || errors.schedule)}>
      <summary><span>Training information</span><small>Status, schedule and optional descriptions</small></summary>
      <div className="form-stack">
    <label className="form-field"><span>Training state <strong>Required for publication</strong></span><select className="form-control" name="clubState" defaultValue={payload?.club_state ?? "active"}><option value="active">Training active</option><option value="inactive">Training inactive</option></select><small>Changing this state requires a reviewed revision.</small></label>
    <label className="form-field"><span>Club description</span><textarea className="form-control" maxLength={4000} name="description" rows={4} defaultValue={payload?.description ?? ""} /></label>
    <label className="form-field"><span>Joining instructions</span><textarea className="form-control" maxLength={2000} name="joining" rows={3} defaultValue={payload?.joining_instructions ?? ""} /></label>
    <fieldset id="club-schedule" tabIndex={-1} className="form-field schedule-field" {...hasError("schedule")}><legend>Training schedule <small>(optional; Asia/Kolkata)</small></legend><small>For each weekday, enter one or more 24-hour time ranges separated by commas, such as 18:00-19:30, 20:00-21:00. End must be later than start.</small>
      <div className="editorial-field-grid">{DAYS.map((day) => <label className="form-field" key={day}><span>{day[0].toUpperCase() + day.slice(1)}</span><input className="form-control" inputMode="text" name={`schedule_${day}`} placeholder="18:00-19:30" defaultValue={schedule.days[day] ?? ""} /></label>)}</div>
      <label className="form-field"><span>Schedule note</span><input className="form-control" maxLength={500} name="schedule_note" defaultValue={schedule.note} /></label>{fieldError("schedule")}
    </fieldset>
    <div className="editorial-field-grid">
      <label className="form-field"><span>Eligibility information</span><textarea className="form-control" maxLength={1000} name="eligibility" rows={3} defaultValue={payload?.eligibility_text ?? ""} /></label>
      <label className="form-field"><span>Approved coach summary</span><textarea className="form-control" maxLength={1000} name="coachSummary" rows={3} defaultValue={payload?.coach_summary ?? ""} /></label>
    </div>
      </div>
    </details>
    <details className="club-form-section" open={Boolean(result === "invalid" || payload?.last_verified_on || factOwner || errors.last_verified_on || errors.factOwner)}>
      <summary><span>Verification for publication</span><small>Who checked the facts, and when</small></summary>
      <div className="form-stack">
        <p className="editorial-subtle">Enter the date someone checked the club details. The review becomes overdue after 90 days.</p>
        <label className="form-field"><span>Facts last confirmed <strong>Required before publication</strong></span><input id="club-last_verified_on" className="form-control" name="verifiedOn" type="date" defaultValue={payload?.last_verified_on ?? ""} {...hasError("last_verified_on")} />{fieldError("last_verified_on")}</label>
        {isAdmin ? <label className="form-field"><span>Staff member responsible <strong>Required before publication</strong></span><input id="club-factOwner" className="form-control" maxLength={160} name="factOwner" defaultValue={factOwner ?? ""} {...hasError("factOwner")} /><small>This name is private and used for accountability. It is not shown on the public club page.</small>{fieldError("factOwner")}</label> : <p className="editorial-subtle">Responsible staff member: {ownerRecorded ? "recorded for administrator review" : "an administrator must record this before publication"}. This information is private.</p>}
      </div>
    </details>
    <details className="club-form-section" open={Boolean(payload?.cover_media_id)}>
      <summary><span>Club image</span><small>Optional approved cover image</small></summary>
      <label className="form-field"><span>Approved cover photo <small>(optional)</small></span><select className="form-control" name="coverMediaId" defaultValue={payload?.cover_media_id ?? ""}><option value="">No club photo</option>{payload?.cover_media_id && !approvedMedia.some(media => media.id === payload.cover_media_id) && <option value={payload.cover_media_id}>Current cover photo unavailable</option>}{approvedMedia.map((media) => <option key={media.id} value={media.id}>{media.title} · {media.category}</option>)}</select><small>Choose a published Gallery photo approved for this club.</small></label>
    </details>
    <div className="action-row editorial-form-actions">
      {revisionId ? <><PendingSubmitButton className="button-secondary" pendingLabel="Saving…">Save draft</PendingSubmitButton><PendingSubmitButton value="submit" className="button-primary" pendingLabel="Saving and submitting…" formAction={submitClubDraftAction}>Save and submit for review</PendingSubmitButton></> : <PendingSubmitButton className="button-primary" pendingLabel="Creating draft…">Create private draft</PendingSubmitButton>}
    </div>
    {revisionId && <p className="editorial-subtle">The saved preview is private. <a href={`/admin/content/preview/${revisionId}`}>Preview this revision</a>.</p>}
  </form>;
}
