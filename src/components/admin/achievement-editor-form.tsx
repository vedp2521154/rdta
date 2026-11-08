import type { AchievementPayload } from "@/lib/domain/achievements";
import { createAchievementDraftAction, saveAchievementDraftAction, submitAchievementDraftAction } from "@/lib/data/admin/achievement-actions";

const empty: AchievementPayload = { kind: "achievement", schema_version: 1, title: "", slug: "", subject_type: "association", approved_subject_name: null, event_name: "", date_precision: "year_only", event_date: null, event_year: new Date().getFullYear(), venue: null, category: "", result: "", description: null, media_id: null };
function Field({ label, name, defaultValue, type = "text", required = false, help }: { label: string; name: string; defaultValue?: string | number | null; type?: string; required?: boolean; help?: string }) {
  return <label className="field-label">{label}<input name={name} type={type} defaultValue={defaultValue ?? ""} required={required} />{help && <span className="field-help">{help}</span>}</label>;
}
export function AchievementEditorForm({ payload = empty, entityId, publicVersion, revisionId, revisionVersion }: { payload?: AchievementPayload; entityId?: string; publicVersion?: number; revisionId?: string; revisionVersion?: number }) {
  return <form action={revisionId ? submitAchievementDraftAction : createAchievementDraftAction} className="editorial-form">
    {revisionId && <><input type="hidden" name="revisionId" value={revisionId} /><input type="hidden" name="revisionVersion" value={revisionVersion} /></>}
    {entityId && <><input type="hidden" name="entityId" value={entityId} /><input type="hidden" name="publicVersion" value={publicVersion} /></>}
    <Field label="Public title" name="title" defaultValue={payload.title} required />
    <Field label="Stable URL slug" name="slug" defaultValue={payload.slug} required help="Lowercase letters, numbers and hyphens." />
    <label className="field-label">Result subject<select name="subjectType" defaultValue={payload.subject_type}><option value="association">Association</option><option value="team">Team</option><option value="individual">Individual</option></select></label>
    <Field label="Approved public display name (individual only)" name="approvedSubjectName" defaultValue={payload.approved_subject_name} help="For minors, the administrator must record and approve the required permission before publication. Never enter date of birth, school, class or contact details." />
    <Field label="Competition or event name" name="eventName" defaultValue={payload.event_name} required />
    <label className="field-label">Date precision<select name="datePrecision" defaultValue={payload.date_precision}><option value="year_only">Year only</option><option value="exact">Exact date</option></select><span className="field-help">Only the selected date value is saved.</span></label>
    <Field label="Exact date (used only when precision is Exact date)" name="eventDate" type="date" defaultValue={payload.event_date} />
    <Field label="Year (used only when precision is Year only)" name="eventYear" type="number" defaultValue={payload.event_year} />
    <Field label="Venue (optional)" name="venue" defaultValue={payload.venue} />
    <Field label="Category or division" name="category" defaultValue={payload.category} required />
    <Field label="Result or award" name="result" defaultValue={payload.result} required />
    <label className="field-label">Public description (optional)<textarea name="description" rows={5} maxLength={3000} defaultValue={payload.description ?? ""} /></label>
    <p className="editorial-subtle">Source evidence and any individual publication permission are recorded privately by an administrator during review. Images and event links are not enabled in this milestone.</p>
    {revisionId ? <div className="action-row"><button className="button-secondary" formAction={saveAchievementDraftAction} type="submit">Save draft</button><button className="button-primary" type="submit">Save and submit for review</button></div> : <button className="button-primary" type="submit">Create private draft</button>}
  </form>;
}
