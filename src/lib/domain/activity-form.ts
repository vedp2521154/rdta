import { z } from "zod";
import { validDateOnly, validateEventPayload, validateNoticePayload } from "./events-notices.ts";
const read = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const invalidDate = (field: string) => ({ success: false as const, error: new z.ZodError([{ code: "custom", path: [field], message: "Enter a valid calendar date and time in Asia/Kolkata." }]) });
export function indiaLocalInstant(value: string) {
  if (!value) return null;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return "invalid";
  if (!validDateOnly(value.slice(0,10)) || Number(value.slice(11,13)) > 23 || Number(value.slice(14,16)) > 59) return "invalid";
  const time = Date.parse(`${value}:00+05:30`);
  return Number.isNaN(time) ? "invalid" : new Date(time).toISOString();
}
export function parseActivityForm(form: FormData, kind: "event" | "notice", strict = false) {
  if (kind === "event") {
    const mode = read(form, "date_mode") === "all_day" ? "all_day" : "timed";
    const starts_at = mode === "timed" ? indiaLocalInstant(read(form, "starts_at")) : null;
    const ends_at = mode === "timed" ? indiaLocalInstant(read(form, "ends_at")) : null;
    const registration_deadline_at = indiaLocalInstant(read(form, "registration_deadline_at"));
    if (starts_at === "invalid") return invalidDate("starts_at");
    if (ends_at === "invalid") return invalidDate("ends_at");
    if (registration_deadline_at === "invalid") return invalidDate("registration_deadline_at");
    const checked = validateEventPayload({ kind, schema_version: 1, title: read(form,"title"), slug: read(form,"slug"), summary: read(form,"summary"), body: read(form,"body"), event_type: read(form,"event_type"), date_mode: mode, starts_at, ends_at,
      start_on: mode === "all_day" ? read(form,"start_on") || null : null, end_on: mode === "all_day" ? read(form,"end_on") || null : null, timezone: "Asia/Kolkata", venue: read(form,"venue"), address: read(form,"address") || null,
      directions_url: read(form,"directions_url") || null, eligibility_text: read(form,"eligibility_text") || null, public_contact: read(form,"public_contact") || null, event_state: read(form,"event_state"), status_note: read(form,"status_note") || null,
      registration_enabled: form.get("registration_enabled") === "on", registration_url: read(form,"registration_url") || null, registration_instructions: read(form,"registration_instructions") || null,
      registration_deadline_at, cover_media_id: read(form,"cover_media_id") || null });
    return checked.success && strict ? validateEventPayload(checked.data, true) : checked;
  }
  const deadline = indiaLocalInstant(read(form,"response_deadline_at")); const expiry = indiaLocalInstant(read(form,"visibility_expires_at"));
  if (deadline === "invalid") return invalidDate("response_deadline_at");
  if (expiry === "invalid") return invalidDate("visibility_expires_at");
  const officialLinks = read(form,"official_links").split("\n").map(line=>line.trim()).filter(Boolean).map(line=>{const split=line.indexOf("|"); return split<1?{label:"",url:""}:{label:line.slice(0,split).trim(),url:line.slice(split+1).trim()};});
  const checked = validateNoticePayload({ kind, schema_version: 1, title: read(form,"title"), slug: read(form,"slug"), category: read(form,"category"), summary: read(form,"summary"), body: read(form,"body"), issued_on: read(form,"issued_on") || null, response_deadline_at: deadline, visibility_expires_at: expiry, official_links:officialLinks });
  return checked.success && strict ? validateNoticePayload(checked.data, true) : checked;
}
