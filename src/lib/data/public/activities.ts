import "server-only";
import { z } from "zod";
import { api } from "../../../../convex/_generated/api";
import { safeConvexQuery } from "@/lib/convex/server";
import { cachePublicRead } from "@/lib/data/public/cache";
import { classifyEvent, noticeDeadlinePassed as isNoticeDeadlinePassed, noticeView, registrationIsOpen, safeOfficialLinks, type EventGroup, type EventPayload, type NoticeView } from "@/lib/domain/events-notices";

const EventRowSchema = z.object({
  id: z.string().uuid(), title: z.string(), slug: z.string(), summary: z.string(), body: z.string(), event_type: z.string(),
  date_mode: z.enum(["timed", "all_day"]), starts_at: z.string().nullable(), ends_at: z.string().nullable(), start_on: z.string().nullable(), end_on: z.string().nullable(), timezone: z.literal("Asia/Kolkata"),
  venue: z.string(), address: z.string().nullable(), directions_url: z.string().nullable(), eligibility_text: z.string().nullable(), public_contact: z.string().nullable(),
  event_state: z.enum(["scheduled", "postponed", "cancelled", "completed"]), status_note: z.string().nullable(), registration_enabled: z.boolean(), registration_url: z.string().nullable(),
  registration_instructions: z.string().nullable(), registration_deadline_at: z.string().nullable(), cover_media_id: z.string().uuid().nullable(), is_archived: z.boolean(), publication_state: z.literal("published"), updated_at: z.string().optional(),
});
const NoticeRowSchema = z.object({ id: z.string().uuid(), title: z.string(), slug: z.string(), category: z.string(), summary: z.string(), body: z.string(), issued_on: z.string(), official_links: z.array(z.object({label:z.string(),url:z.string()})).default([]),
  response_deadline_at: z.string().nullable(), visibility_expires_at: z.string().nullable(), is_archived: z.boolean().optional(), updated_at: z.string().optional() });
export type PublicEvent = z.infer<typeof EventRowSchema>;
export type PublicNotice = z.infer<typeof NoticeRowSchema>;
export type PageResult<T> = { status: "available"; items: T[]; totalCount: number; page: number; pageSize: number; now: number } | { status: "unavailable" };
export type DetailResult<T> = { status: "found"; item: T; now: number } | { status: "missing" } | { status: "unavailable" };

function parseResult<T>(data: unknown, schema: z.ZodType<T>): T[] | null {
  if (!Array.isArray(data)) return null;
  const parsed = z.array(schema).safeParse(data);
  return parsed.success ? parsed.data : null;
}

export const getPublicEventList = cachePublicRead("public-event-list-v1", async (group: EventGroup, page: number, pageSize: number = 12): Promise<PageResult<PublicEvent>> => {
  const raw = await safeConvexQuery((client) => client.query(api.public.activity, { kind: "event", group, page, pageSize }));
  if (!raw || typeof raw !== "object") return { status: "unavailable" };
  const items = parseResult(raw.items, EventRowSchema);
  if (!items || typeof raw.totalCount !== "number" || typeof raw.page !== "number" || typeof raw.pageSize !== "number" || typeof raw.asOf !== "string" || Number.isNaN(Date.parse(raw.asOf))) return { status: "unavailable" };
  return { status: "available", items, totalCount: Number(raw.totalCount), page: Number(raw.page), pageSize: Number(raw.pageSize), now: Date.parse(raw.asOf) };
}, 15);

export const getPublicNoticeList = cachePublicRead("public-notice-list-v1", async (view: NoticeView, page: number, pageSize: number = 12): Promise<PageResult<PublicNotice>> => {
  const raw = await safeConvexQuery((client) => client.query(api.public.activity, { kind: "notice", view, page, pageSize }));
  if (!raw || typeof raw !== "object") return { status: "unavailable" };
  const rawItems = Array.isArray(raw.items) ? raw.items.map((row: Record<string, unknown>) => ({ ...row, summary: row.summary ?? String(row.body ?? "").replace(/[#*`>_]/g, "").slice(0, 320) })) : raw.items;
  const items = parseResult(rawItems, NoticeRowSchema);
  if (!items || typeof raw.totalCount !== "number" || typeof raw.page !== "number" || typeof raw.pageSize !== "number" || typeof raw.asOf !== "string" || Number.isNaN(Date.parse(raw.asOf))) return { status: "unavailable" };
  return { status: "available", items, totalCount: Number(raw.totalCount), page: Number(raw.page), pageSize: Number(raw.pageSize), now: Date.parse(raw.asOf) };
}, 30);

export const getPublicEvent = cachePublicRead("public-event-detail-v1", async (slug: string): Promise<DetailResult<PublicEvent>> => {
  const data = await safeConvexQuery((client) => client.query(api.public.activity, { kind: "event", slug }));
  if (data === undefined) return { status: "unavailable" };
  if (!data) return { status: "missing" };
  const parsed = EventRowSchema.safeParse(data);
  if (!parsed.success) return { status: "unavailable" };
  return { status: "found", item: parsed.data, now: Date.now() };
}, 15);

export const getPublicNotice = cachePublicRead("public-notice-detail-v1", async (slug: string): Promise<DetailResult<PublicNotice>> => {
  const data = await safeConvexQuery((client) => client.query(api.public.activity, { kind: "notice", slug }));
  if (data === undefined) return { status: "unavailable" };
  if (!data) return { status: "missing" };
  const parsed = NoticeRowSchema.safeParse({ ...data, summary: data.summary ?? String(data.body ?? "").replace(/[#*`>_]/g, "").slice(0, 320) });
  if (!parsed.success) return { status: "unavailable" };
  return { status: "found", item: { ...parsed.data, official_links: safeOfficialLinks(parsed.data.official_links) }, now: Date.now() };
}, 30);

export function eventStateLabel(event: Pick<EventPayload, "date_mode" | "starts_at" | "ends_at" | "start_on" | "end_on" | "event_state">, now = Date.now()): string {
  if (event.event_state === "postponed") return event.date_mode === "timed" ? (event.starts_at ? "Postponed" : "Postponed; new date to be confirmed") : (event.start_on ? "Postponed" : "Postponed; new date to be confirmed");
  if (event.event_state === "cancelled") return "Cancelled";
  if (event.event_state === "completed") return "Completed";
  const state = classifyEvent(event, now);
  if (state === "upcoming") return "Upcoming";
  if (state === "past") return "Past";
  if (event.date_mode === "timed" && !event.ends_at) return "Started; end time unconfirmed";
  return "Ongoing";
}
export function isRegistrationOpen(event: Parameters<typeof registrationIsOpen>[0], now = Date.now()) { return registrationIsOpen(event, now); }
export function noticeIsArchived(notice: PublicNotice, now = Date.now()) { return noticeView({ is_archived: notice.is_archived ?? false, visibility_expires_at: notice.visibility_expires_at }, now) === "archive"; }
export function noticeDeadlinePassed(notice: PublicNotice, now = Date.now()) { return isNoticeDeadlinePassed(notice.response_deadline_at, now); }
