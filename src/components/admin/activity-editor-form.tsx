"use client";
import { useEffect, useState } from "react";
import { parseActivityForm } from "@/lib/domain/activity-form";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { createActivityDraftAction, saveActivityDraftAction, submitActivityDraftAction } from "@/lib/data/admin/activity-actions";
import type { ActivityKind } from "@/lib/data/admin/activities";
import type { EventPayload, NoticePayload } from "@/lib/domain/events-notices";

const localInput = (value: string | null | undefined) => {
  if (!value) return "";
  const date = new Date(value); if (Number.isNaN(date.valueOf())) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return parts.replace(" ", "T");
};
const isoDay = (value: string | null | undefined) => value ?? "";

export function ActivityEditorForm({ kind, payload, revisionId, revisionVersion, entityId, publicVersion, result, assets = [] }: {
  kind: ActivityKind; payload?: EventPayload | NoticePayload; revisionId?: string; revisionVersion?: number; entityId?: string; publicVersion?: number; result?: string;
  assets?: { id: string; title: string; category: string }[];
}) {
  const event = kind === "event" ? payload as EventPayload | undefined : undefined;
  const notice = kind === "notice" ? payload as NoticePayload | undefined : undefined;
  const [errors, setErrors] = useState<Record<string,string>>({});
  const [dirty, setDirty] = useState(false);
  const [dateMode, setDateMode] = useState(event?.date_mode ?? "timed");
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const fieldProps = (key: string) => ({ id: `activity-${key}`, "aria-invalid": errors[key] ? true as const : undefined, "aria-describedby": errors[key] ? "activity-validation" : undefined });
  function check(e: React.FormEvent<HTMLFormElement>) {
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const strict = submitter instanceof HTMLButtonElement && submitter.name === "submitIntent";
    const parsed = parseActivityForm(new FormData(e.currentTarget), kind, strict);
    if (!parsed.success) {
      e.preventDefault();
      const next: Record<string,string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0] ?? "form")] ??= issue.message;
      setErrors(next);
      document.getElementById(`activity-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setErrors({}); setDirty(false);
  }
  const resultMessages: Record<string,string> = {
    created:"Private draft created.",saved:"Draft saved.",submitted:"Revision submitted to an administrator.",reopened:"Revision reopened as a draft.",published:"Approved snapshot published.",rejected:"Revision rejected with feedback.",verified:"Revision verification recorded.","verification-required":"Publication is blocked until an administrator records approved source verification for this exact revision.",conflict:"This content changed in another session. Reload before continuing.",unavailable:"Editorial storage is unavailable. Please retry later.","refresh-pending":"The database operation succeeded, but public route refresh failed. Reload the public pages.",invalid:"Check the required fields, date ranges and safe link formats.",failed:"The editorial operation did not complete. Check access and retry.",
  };
  return <form action={revisionId ? saveActivityDraftAction : createActivityDraftAction} className="form-stack editorial-form" onSubmit={check} onChange={() => setDirty(true)}>
    <input type="hidden" name="kind" value={kind} /><input type="hidden" name="revisionId" value={revisionId ?? ""} /><input type="hidden" name="revisionVersion" value={revisionVersion ?? ""} /><input type="hidden" name="entityId" value={entityId ?? ""} /><input type="hidden" name="publicVersion" value={publicVersion ?? ""} />
    {result && <p className="form-message" data-kind={["created","saved","submitted","reopened","published","rejected","verified"].includes(result) ? "success" : "error"} role={result === "invalid" || result === "conflict" || result === "failed" ? "alert" : "status"}>{resultMessages[result] ?? "The editorial operation finished."}</p>}
    {Object.keys(errors).length > 0 && <div id="activity-validation" className="form-message" data-kind="error" role="alert"><p>Correct these fields. Your entered values are still in the form.</p><ul>{Object.entries(errors).map(([field,message]) => <li key={field}><a href={`#activity-${field}`}>{field.replaceAll("_"," ")}: {message}</a></li>)}</ul></div>}
    <p className="editorial-subtle">This form saves a private text revision. The approved public copy remains unchanged until an administrator publishes the submitted revision. The event timezone is Asia/Kolkata.</p>
    <label className="form-field"><span>Title <strong>Required to publish</strong></span><input className="form-control" name="title" {...fieldProps("title")} maxLength={180} required={false} defaultValue={event?.title ?? notice?.title ?? ""} /></label>
    <label className="form-field"><span>Stable URL slug <strong>Required to publish</strong></span><input className="form-control" name="slug" {...fieldProps("slug")} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoCapitalize="none" defaultValue={event?.slug ?? notice?.slug ?? ""} /><small>Lowercase letters, numbers, and hyphens. Published slugs stay stable.</small></label>
    {kind === "event" ? <>
      <label className="form-field"><span>Summary <strong>Required to publish</strong></span><textarea className="form-control" name="summary" {...fieldProps("summary")} rows={3} maxLength={1000} defaultValue={event?.summary ?? ""} /></label>
      <label className="form-field"><span>Event type <strong>Required to publish</strong></span><input className="form-control" name="event_type" {...fieldProps("event_type")} maxLength={80} defaultValue={event?.event_type ?? ""} placeholder="For example, tournament or training" /></label>
      <label className="form-field"><span>Event description <strong>Required to publish</strong></span><textarea className="form-control" name="body" {...fieldProps("body")} rows={8} maxLength={12000} defaultValue={event?.body ?? ""} /><small>Plain text is rendered as paragraphs; HTML is escaped.</small></label>
      <label className="form-field"><span>Date mode</span><select className="form-control" name="date_mode" {...fieldProps("date_mode")} value={dateMode} onChange={e => setDateMode(e.target.value as "timed" | "all_day")}><option value="timed">Timed event</option><option value="all_day">All-day event</option></select></label>
      <fieldset className="form-field" hidden={dateMode !== "timed"}><legend>Timed schedule (Asia/Kolkata)</legend><label className="form-field"><span>Start date and time <strong>Required for timed events</strong></span><input className="form-control" name="starts_at" {...fieldProps("starts_at")} type="datetime-local" defaultValue={localInput(event?.starts_at)} /></label><label className="form-field"><span>End date and time</span><input className="form-control" name="ends_at" {...fieldProps("ends_at")} type="datetime-local" defaultValue={localInput(event?.ends_at)} /><small>Leave blank if end time is not confirmed. No duration is inferred.</small></label></fieldset>
      <fieldset className="form-field" hidden={dateMode !== "all_day"}><legend>All-day schedule (inclusive India dates)</legend><label className="form-field"><span>First day</span><input className="form-control" name="start_on" {...fieldProps("start_on")} type="date" defaultValue={isoDay(event?.start_on)} /></label><label className="form-field"><span>Final day</span><input className="form-control" name="end_on" {...fieldProps("end_on")} type="date" defaultValue={isoDay(event?.end_on)} /></label></fieldset>
      <label className="form-field"><span>Venue or location instructions <strong>Required to publish</strong></span><textarea className="form-control" name="venue" {...fieldProps("venue")} rows={2} maxLength={240} defaultValue={event?.venue ?? ""} /></label>
      <label className="form-field"><span>Address details</span><textarea className="form-control" name="address" {...fieldProps("address")} rows={2} maxLength={500} defaultValue={event?.address ?? ""} /></label>
      <label className="form-field"><span>Verified directions link</span><input className="form-control" name="directions_url" {...fieldProps("directions_url")} type="url" maxLength={2048} defaultValue={event?.directions_url ?? ""} /><small>Only supported public map destinations are accepted.</small></label>
      <label className="form-field"><span>Eligibility</span><textarea className="form-control" name="eligibility_text" {...fieldProps("eligibility_text")} rows={3} maxLength={1000} defaultValue={event?.eligibility_text ?? ""} /></label>
      <label className="form-field"><span>Approved public contact</span><input className="form-control" name="public_contact" {...fieldProps("public_contact")} maxLength={240} defaultValue={event?.public_contact ?? ""} /></label>
      <label className="form-field"><span>Operational state</span><select className="form-control" name="event_state" {...fieldProps("event_state")} defaultValue={event?.event_state ?? "scheduled"}><option value="scheduled">Scheduled</option><option value="postponed">Postponed</option><option value="cancelled">Cancelled</option><option value="completed">Completed</option></select><small>Postponed and cancelled events keep their approved shared URL. A postponed event shows its entered date as the previous schedule.</small></label>
      <label className="form-field"><span>Change or status note</span><textarea className="form-control" name="status_note" {...fieldProps("status_note")} rows={3} maxLength={1000} defaultValue={event?.status_note ?? ""} /></label>
      <label className="form-field checkbox-field"><input type="checkbox" name="registration_enabled" {...fieldProps("registration_enabled")} defaultChecked={event?.registration_enabled ?? false} /><span>Explicitly enable registration</span></label>
      <label className="form-field"><span>Registration destination (HTTPS)</span><input className="form-control" name="registration_url" {...fieldProps("registration_url")} type="url" maxLength={2048} defaultValue={event?.registration_url ?? ""} /></label>
      <label className="form-field"><span>Registration instructions</span><textarea className="form-control" name="registration_instructions" {...fieldProps("registration_instructions")} rows={3} maxLength={2000} defaultValue={event?.registration_instructions ?? ""} /></label>
      <label className="form-field"><span>Registration deadline (Asia/Kolkata)</span><input className="form-control" name="registration_deadline_at" {...fieldProps("registration_deadline_at")} type="datetime-local" defaultValue={localInput(event?.registration_deadline_at)} /><small>At the exact deadline or event start, the public registration action closes.</small></label>
      <label className="form-field"><span>Existing approved cover media (optional)</span><select className="form-control" name="cover_media_id" {...fieldProps("cover_media_id")} defaultValue={event?.cover_media_id ?? ""}><option value="">No cover media</option>{event?.cover_media_id && !assets.some(asset => asset.id === event.cover_media_id) && <option value={event.cover_media_id}>Previously referenced media is unavailable; remove before publication</option>}{assets.map(asset => <option key={asset.id} value={asset.id}>{asset.title} · {asset.category}</option>)}</select><small>Only approved, unarchived assets are selectable. Uploads and media delivery are managed in Milestone 10.</small></label>
    </> : <>
      <label className="form-field"><span>Category <strong>Required to publish</strong></span><input className="form-control" name="category" {...fieldProps("category")} maxLength={80} defaultValue={notice?.category ?? ""} /></label>
      <label className="form-field"><span>Summary <strong>Required to publish</strong></span><textarea className="form-control" name="summary" {...fieldProps("summary")} rows={3} maxLength={1000} defaultValue={notice?.summary ?? ""} /></label>
      <label className="form-field"><span>Notice text <strong>Required to publish</strong></span><textarea className="form-control" name="body" {...fieldProps("body")} rows={10} maxLength={12000} defaultValue={notice?.body ?? ""} /><small>Plain text is safely rendered as paragraphs; HTML is escaped.</small></label>
      <label className="form-field"><span>Issue date <strong>Required to publish</strong></span><input className="form-control" name="issued_on" {...fieldProps("issued_on")} type="date" defaultValue={notice?.issued_on ?? ""} /></label>
      <label className="form-field"><span>Response deadline (Asia/Kolkata)</span><input className="form-control" name="response_deadline_at" {...fieldProps("response_deadline_at")} type="datetime-local" defaultValue={localInput(notice?.response_deadline_at)} /><small>A passed response deadline does not remove a notice from Current.</small></label>
      <label className="form-field"><span>Visibility expiry (Asia/Kolkata)</span><input className="form-control" name="visibility_expires_at" {...fieldProps("visibility_expires_at")} type="datetime-local" defaultValue={localInput(notice?.visibility_expires_at)} /><small>At expiry the published detail remains available and moves to Archive.</small></label>
      <label className="form-field"><span>Verified official document links</span><textarea className="form-control" name="official_links" {...fieldProps("official_links")} rows={4} maxLength={12000} defaultValue={(notice?.official_links ?? []).map(link=>`${link.label} | ${link.url}`).join("\n")} /><small>One per line as Label | https://… . Only approved external HTTPS destinations are rendered.</small></label>
    </>}
    <div className="action-row editorial-form-actions">{revisionId ? <><PendingSubmitButton className="button-secondary" pendingLabel="Saving…">Save draft</PendingSubmitButton><PendingSubmitButton name="submitIntent" value="submit" className="button-primary" pendingLabel="Saving and submitting…" formAction={submitActivityDraftAction}>Save and submit for review</PendingSubmitButton></> : <PendingSubmitButton className="button-primary" pendingLabel="Creating draft…">Create private draft</PendingSubmitButton>}</div>
    {revisionId && <p className="editorial-subtle"><a href={`/admin/${kind === "event" ? "events" : "notices"}/preview/${revisionId}`}>Preview this private revision</a>.</p>}
  </form>;
}
