import { z } from "zod";
import { validDirectionsUrl } from "./clubs.ts";
import { validE164 } from "./clubs.ts";

export const EVENT_GROUPS = ["upcoming", "ongoing", "started", "past", "cancelled", "postponed"] as const;
export type EventGroup = (typeof EVENT_GROUPS)[number];
export const NOTICE_VIEWS = ["current", "archive"] as const;
export type NoticeView = (typeof NOTICE_VIEWS)[number];
export const CONTENT_PAGE_SIZE = 12;
export const MAX_CONTENT_PAGE = 100_000;

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable().transform((value) => value || null);
const optionalInstant = z.string().datetime({ offset: true }).optional().nullable().transform((value) => value || null);
export const safeActivityUrl = (value: string) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password && !url.port && /^[a-z0-9.-]+$/.test(host) && !/^[\d.]+$/.test(host) && !host.endsWith(".local")
      && host !== "localhost" && !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  } catch { return false; }
};

export const EventPayloadSchema = z.object({
  kind: z.literal("event"), schema_version: z.literal(1), title: z.string().trim().max(180), slug: z.string().trim().max(100),
  summary: z.string().trim().max(1000), body: z.string().trim().max(12000), event_type: z.string().trim().max(80),
  date_mode: z.enum(["timed", "all_day"]), starts_at: optionalInstant, ends_at: optionalInstant,
  start_on: optionalText(10).refine((value) => value === null || validDateOnly(value), "Use a valid local calendar date."),
  end_on: optionalText(10).refine((value) => value === null || validDateOnly(value), "Use a valid local calendar date."),
  timezone: z.literal("Asia/Kolkata").default("Asia/Kolkata"), venue: z.string().trim().max(240),
  address: optionalText(500), directions_url: optionalText(2048).refine((value) => value === null || validDirectionsUrl(value) !== null, "Use a verified supported map link."),
  eligibility_text: optionalText(1000), public_contact: optionalText(240), event_state: z.enum(["scheduled", "postponed", "cancelled", "completed"]),
  status_note: optionalText(1000), registration_enabled: z.boolean(),
  registration_url: optionalText(2048).refine((value) => value === null || safeActivityUrl(value), "Use a public HTTPS registration URL."),
  registration_instructions: optionalText(2000), registration_deadline_at: optionalInstant, cover_media_id: z.string().uuid().optional().nullable().transform((value) => value || null),
}).strict().superRefine((v, ctx) => {
  if (v.date_mode === "timed") {
    if ((v.start_on || v.end_on) && v.starts_at) ctx.addIssue({ code: "custom", path: ["starts_at"], message: "Timed events use instants, not calendar-only dates." });
    if (v.starts_at && v.ends_at && Date.parse(v.ends_at) <= Date.parse(v.starts_at)) ctx.addIssue({ code: "custom", path: ["ends_at"], message: "The end must be later than the start." });
    if (v.registration_deadline_at && v.starts_at && Date.parse(v.registration_deadline_at) > Date.parse(v.starts_at)) ctx.addIssue({ code: "custom", path: ["registration_deadline_at"], message: "The registration deadline cannot be after the start." });
  } else {
    if ((v.starts_at || v.ends_at) && (v.start_on || v.end_on)) ctx.addIssue({ code: "custom", path: ["start_on"], message: "All-day events use dates, not instants." });
    if (v.start_on && v.end_on && v.end_on < v.start_on) ctx.addIssue({ code: "custom", path: ["end_on"], message: "The final date cannot be before the start date." });
    if (v.registration_deadline_at && v.start_on && Date.parse(v.registration_deadline_at) > dateMidnightIndia(v.start_on)) ctx.addIssue({ code: "custom", path: ["registration_deadline_at"], message: "The deadline cannot be after the all-day event starts." });
  }
});

export const NoticePayloadSchema = z.object({
  kind: z.literal("notice"), schema_version: z.literal(1), title: z.string().trim().max(180), slug: z.string().trim().max(100),
  category: z.string().trim().max(80), summary: z.string().trim().max(1000).default(""), body: z.string().trim().max(12000), issued_on: optionalText(10).refine((value) => value === null || validDateOnly(value), "Use a valid issue date."),
  response_deadline_at: optionalInstant, visibility_expires_at: optionalInstant,
  official_links: z.array(z.object({ label: z.string().trim().min(1).max(120), url: z.string().url().max(2048).refine(safeActivityUrl, "Use a public HTTPS link.") }).strict()).max(10).default([]),
}).strict();

export type EventPayload = z.output<typeof EventPayloadSchema>;
export type NoticePayload = z.output<typeof NoticePayloadSchema>;

export function validateEventPayload(value: unknown, strict = false) {
  const result = EventPayloadSchema.safeParse(value);
  if (!result.success || !strict) return result;
  const v = result.data;
  const required: (keyof EventPayload)[] = ["title", "slug", "summary", "body", "event_type", "venue", "public_contact"];
  const missing = required.find((key) => typeof v[key] !== "string" || !String(v[key]).trim());
  if (missing) return { success: false as const, error: new z.ZodError([{ code: "custom", path: [missing], message: "This field is required for publication." }]) };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug)) return { success: false as const, error: new z.ZodError([{ code: "custom", path: ["slug"], message: "Use a lowercase, stable URL slug." }]) };
  if (v.date_mode === "timed" && (!v.starts_at || v.start_on || v.end_on)) return { success: false as const, error: new z.ZodError([{ code: "custom", path: ["starts_at"], message: "Timed events need a start instant and no all-day dates." }]) };
  if (v.date_mode === "all_day" && (v.starts_at || v.ends_at || !v.start_on || !v.end_on)) return { success: false as const, error: new z.ZodError([{ code: "custom", path: ["start_on"], message: "All-day events need inclusive start and end dates, without times." }]) };
  if (v.registration_enabled && !v.registration_url) return { success: false as const, error: new z.ZodError([{ code: "custom", path: ["registration_url"], message: "Enabled registration requires an approved HTTPS destination." }]) };
  return result;
}

export function validateNoticePayload(value: unknown, strict = false) {
  const result = NoticePayloadSchema.safeParse(value);
  if (!result.success || !strict) return result;
  const v = result.data;
  if (!v.title || !v.slug || !v.category || !v.summary || !v.body || !v.issued_on) {
    const key = !v.title ? "title" : !v.slug ? "slug" : !v.category ? "category" : !v.summary ? "summary" : !v.body ? "body" : "issued_on";
    return { success: false as const, error: new z.ZodError([{ code: "custom", path: [key], message: "This field is required for publication." }]) };
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug)) return { success: false as const, error: new z.ZodError([{ code: "custom", path: ["slug"], message: "Use a lowercase, stable URL slug." }]) };
  return result;
}

export function validDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

function dateMidnightIndia(date: string): number { return Date.parse(`${date}T00:00:00+05:30`); }
function followingDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}
export function eventStartMs(event: Pick<EventPayload, "date_mode" | "starts_at" | "start_on">): number | null {
  return event.date_mode === "timed" ? (event.starts_at ? Date.parse(event.starts_at) : null) : (event.start_on ? dateMidnightIndia(event.start_on) : null);
}
export function eventEndMs(event: Pick<EventPayload, "date_mode" | "ends_at" | "end_on">): number | null {
  if (event.date_mode === "timed") return event.ends_at ? Date.parse(event.ends_at) : null;
  return event.end_on ? dateMidnightIndia(followingDate(event.end_on)) : null;
}

export type EventTimeState = EventGroup;
export function classifyEvent(event: Pick<EventPayload, "date_mode" | "starts_at" | "ends_at" | "start_on" | "end_on" | "event_state">, now = Date.now()): EventTimeState {
  if (event.event_state === "cancelled" || event.event_state === "postponed") return event.event_state;
  if (event.event_state === "completed") return "past";
  const start = eventStartMs(event);
  const end = eventEndMs(event);
  if (start === null) return "past";
  if (start > now) return "upcoming";
  return end === null ? "started" : end > now ? "ongoing" : "past";
}

export type RegistrationEvent = Pick<EventPayload, "date_mode" | "starts_at" | "ends_at" | "start_on" | "end_on" | "event_state" | "registration_enabled" | "registration_url" | "registration_instructions" | "public_contact" | "registration_deadline_at"> & { is_archived?: boolean; publication_state?: string };
export function registrationIsOpen(event: RegistrationEvent, now = Date.now()): boolean {
  const start = eventStartMs(event);
  const deadline = event.registration_deadline_at ? Date.parse(event.registration_deadline_at) : null;
  return event.registration_enabled && Boolean(event.registration_url && safeActivityUrl(event.registration_url)) && !event.is_archived && (event.publication_state === undefined || event.publication_state === "published")
    && event.event_state === "scheduled" && start !== null && now < start && (deadline === null || now < deadline)
    ;
}

export function noticeView(notice: { is_archived: boolean; visibility_expires_at: string | null }, now = Date.now()): NoticeView {
  return notice.is_archived || (notice.visibility_expires_at !== null && Date.parse(notice.visibility_expires_at) <= now) ? "archive" : "current";
}
export function noticeDeadlinePassed(deadline: string | null, now = Date.now()): boolean {
  return deadline !== null && Date.parse(deadline) <= now;
}

export type ContentPageParams = { view: string | null; page: number; malformed: boolean };
export function normalizeEventFilters(params: Record<string, string | string[] | undefined>) {
  const rawGroup = typeof params.group === "string" ? params.group : null;
  const rawPage = typeof params.page === "string" ? params.page : null;
  const group = rawGroup && EVENT_GROUPS.includes(rawGroup as EventGroup) ? rawGroup as EventGroup : "upcoming";
  const pageStringValid = rawPage === null || /^\d+$/.test(rawPage);
  const parsed = rawPage && pageStringValid ? Number(rawPage) : 1;
  const validPage = Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= MAX_CONTENT_PAGE;
  return { group, page: validPage ? parsed : 1, malformed: (params.group !== undefined && (rawGroup === null || !EVENT_GROUPS.includes(rawGroup as EventGroup))) || (params.page !== undefined && (!pageStringValid || !validPage)) };
}
export function normalizeNoticeFilters(params: Record<string, string | string[] | undefined>) {
  const rawView = typeof params.view === "string" ? params.view : null;
  const rawPage = typeof params.page === "string" ? params.page : null;
  const view: NoticeView = rawView === "archive" ? "archive" : "current";
  const pageStringValid = rawPage === null || /^\d+$/.test(rawPage);
  const parsed = rawPage && pageStringValid ? Number(rawPage) : 1;
  const validPage = Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= MAX_CONTENT_PAGE;
  return { view, page: validPage ? parsed : 1, malformed: (params.view !== undefined && rawView !== "current" && rawView !== "archive") || (params.page !== undefined && (!pageStringValid || !validPage)) };
}

export function safeOfficialLinks(links: unknown): { label: string; url: string }[] {
  if (!Array.isArray(links)) return [];
  return links.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    if (typeof row.label !== "string" || row.label.trim().length < 1 || row.label.length > 120 || typeof row.url !== "string" || !safeActivityUrl(row.url)) return [];
    return [{ label: row.label.trim(), url: row.url }];
  }).slice(0, 10);
}

export function validPublicEventContact(value: unknown): boolean {
  if (typeof value !== "string" || value.length > 240) return false;
  return validE164(value) !== null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || value.trim().length >= 3;
}
