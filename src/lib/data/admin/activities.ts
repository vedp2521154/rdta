import "server-only";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateEventPayload, validateNoticePayload, type EventPayload, type NoticePayload } from "@/lib/domain/events-notices";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type ActivityKind = "event" | "notice";
export type ActivityRevisionSummary = { id: string; entity_id: string; revision_number: number; revision_version: number; state: string; title: string | null; slug: string | null; base_public_version: number; current_public_version: number; created_at: string; updated_at: string; submitted_at: string | null; rejection_reason: string | null };
export type ActivityRevision = ActivityRevisionSummary & { payload: EventPayload | NoticePayload; publication_state: string | null; is_archived: boolean | null };
type RpcResult = { data: unknown; error: { message?: string; code?: string } | null };
type RpcClient = { rpc(name: string, args?: Record<string, unknown>): Promise<RpcResult> };
const unavailable = "Editorial information is unavailable. Refresh the page and try again.";
export class ActivityNotFound extends Error {}

async function clientFor(capability: "content:draft" | "content:publish" = "content:draft") {
  await requireStaffCapability(capability);
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(unavailable);
  return client as unknown as RpcClient;
}
const SummarySchema = z.object({ id: z.string().uuid(), entity_id: z.string().uuid(), revision_number: z.number().int().positive(), revision_version: z.number().int().positive(), state: z.string(), title: z.string().nullable(), slug: z.string().nullable(), base_public_version: z.number().int().nonnegative(), current_public_version: z.number().int().nonnegative(), created_at: z.string(), updated_at: z.string(), submitted_at: z.string().nullable(), rejection_reason: z.string().nullable() });

function normalizeIncompletePayload(kind: ActivityKind, value: unknown) {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return kind === "event"
    ? { kind, schema_version: 1, title: "", slug: "", summary: "", body: "", event_type: "", date_mode: "timed", timezone: "Asia/Kolkata", venue: "", event_state: "scheduled", registration_enabled: false, ...raw }
    : { kind, schema_version: 1, title: "", slug: "", category: "", body: "", issued_on: null, official_links: [], ...raw };
}

export async function listActivityRevisions(kind: ActivityKind) {
  const client = await clientFor();
  const { data, error } = await client.rpc("editor_list_activity_revisions", { p_kind: kind });
  if (error || !Array.isArray(data)) throw new Error(unavailable);
  const parsed = z.array(SummarySchema).safeParse(data); if (!parsed.success) throw new Error(unavailable);
  return parsed.data as ActivityRevisionSummary[];
}

export async function getActivityRevision(kind: ActivityKind, id: string) {
  const client = await clientFor();
  const { data, error } = await client.rpc("editor_read_activity_revision", { p_kind: kind, p_revision_id: id });
  if (error?.code === "P0002" || (!error && data === null)) throw new ActivityNotFound("Revision not found");
  if (error || !data || typeof data !== "object") throw new Error(unavailable);
  const row = data as Record<string, unknown>;
  const incomplete = normalizeIncompletePayload(kind, row.payload);
  const payload = kind === "event" ? validateEventPayload(incomplete) : validateNoticePayload(incomplete);
  const parsedPayload = payload.success ? payload.data : null;
  const summary = SummarySchema.safeParse({ ...row, title: parsedPayload?.title || null, slug: parsedPayload?.slug || null });
  if (!payload.success || !summary.success) throw new Error(unavailable);
  return { ...summary.data, payload: payload.data, publication_state: typeof row.publication_state === "string" ? row.publication_state : null, is_archived: typeof row.is_archived === "boolean" ? row.is_archived : null } as ActivityRevision;
}

export async function listApprovedActivityMedia() {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(unavailable);
  const { data, error } = await client.from("media_assets").select("id,title,category")
    .eq("publication_state", "published").eq("is_archived", false).contains("available_variants", ["medium"])
    .order("title").order("id").limit(100);
  if (error || !data) throw new Error(unavailable);
  return data;
}

export async function getActivityReview(kind: ActivityKind, id: string) {
  const client = await clientFor("content:publish");
  const { data, error } = await client.rpc("admin_read_activity_review", { p_kind: kind, p_revision_id: id });
  if (error || !data || typeof data !== "object") throw new Error(unavailable);
  const parsed = z.object({ revision_id: z.string().uuid(), entity_id: z.string().uuid(), revision_version: z.number().int().positive(), state: z.string(), evidence: z.array(z.object({ kind: z.string(), scope: z.string().nullable(), summary: z.string(), reference: z.string().nullable(), status: z.string().nullable(), approved_at: z.string().nullable(), matches_current_revision:z.boolean() })) }).safeParse(data);
  if (!parsed.success) throw new Error(unavailable); return parsed.data;
}

export async function readPublicActivityForAdmin(kind: ActivityKind, entityId: string) {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient(); if (!client) throw new Error(unavailable);
  const table = kind === "event" ? "events" : "notices";
  const { data, error } = await client.from(table).select("*").eq("id", entityId).eq("publication_state", "published").maybeSingle();
  if (error || !data) return null;
  const publicFields = Object.fromEntries(Object.entries(data).filter(([key]) => !["id","public_version","publication_state","is_archived","published_at","created_at","updated_at"].includes(key)));
  const payload = kind === "event" ? validateEventPayload({ kind, schema_version: 1, ...publicFields }) : validateNoticePayload({ kind, schema_version: 1, ...publicFields });
  return payload.success ? { publicVersion: data.public_version as number, payload: payload.data } : null;
}

export function safeRpcMessage(error: RpcResult["error"]) {
  if (error?.code === "42501") return "Your active staff access or MFA verification is no longer valid. Sign in again.";
  if (error?.code === "40001" || error?.code === "23505") return "This content changed or its slug is in use. Reload the list before continuing.";
  if (error?.code === "22023" || error?.code === "23514") return error.message?.slice(0, 240) ?? "Required publication fields need attention.";
  if (error?.code === "P0002") return "This revision could not be found. Reload the editorial list.";
  return unavailable;
}
