import "server-only";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateEventPayload, validateNoticePayload, type EventPayload, type NoticePayload } from "@/lib/domain/events-notices";
import { api } from "../../../../convex/_generated/api";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";

export type ActivityKind = "event" | "notice";
type RpcResult = { data: unknown; error: { message?: string; code?: string } | null };
export type ActivityRevisionSummary = { id: string; entity_id: string; revision_number: number; revision_version: number; state: string; title: string | null; slug: string | null; base_public_version: number; current_public_version: number; created_at: string; updated_at: string; submitted_at: string | null; rejection_reason: string | null };
export type ActivityRevision = ActivityRevisionSummary & { payload: EventPayload | NoticePayload; publication_state: string | null; is_archived: boolean | null };
const unavailable = "Editorial information is unavailable. Refresh the page and try again.";
export class ActivityNotFound extends Error {}

const SummarySchema = z.object({ id: z.string().uuid(), entity_id: z.string().uuid(), revision_number: z.number().int().positive(), revision_version: z.number().int().positive(), state: z.string(), title: z.string().nullable(), slug: z.string().nullable(), base_public_version: z.number().int().nonnegative(), current_public_version: z.number().int().nonnegative(), created_at: z.string(), updated_at: z.string(), submitted_at: z.string().nullable(), rejection_reason: z.string().nullable() });

function normalizeIncompletePayload(kind: ActivityKind, value: unknown) {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return kind === "event"
    ? { kind, schema_version: 1, title: "", slug: "", summary: "", body: "", event_type: "", date_mode: "timed", timezone: "Asia/Kolkata", venue: "", event_state: "scheduled", registration_enabled: false, ...raw }
    : { kind, schema_version: 1, title: "", slug: "", category: "", body: "", issued_on: null, official_links: [], ...raw };
}

export async function listActivityRevisions(kind: ActivityKind) {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.listActivityRevisions, { kind });
    const parsed = z.array(SummarySchema).safeParse(data);
    if (!parsed.success) throw new Error(unavailable);
    return parsed.data as ActivityRevisionSummary[];
  }
  throw new Error(unavailable);
}

export async function getActivityRevision(kind: ActivityKind, id: string) {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.activityRevision, { kind, revisionId: id });
    if (!data) throw new ActivityNotFound("Revision not found");
    const row = data as Record<string, unknown>;
    const payload = kind === "event" ? validateEventPayload(normalizeIncompletePayload(kind, row.payload)) : validateNoticePayload(normalizeIncompletePayload(kind, row.payload));
    const summary = SummarySchema.safeParse(row);
    if (!payload.success || !summary.success) throw new Error(unavailable);
    return { ...summary.data, payload: payload.data, publication_state: typeof row.publication_state === "string" ? row.publication_state : null, is_archived: typeof row.is_archived === "boolean" ? row.is_archived : null } as ActivityRevision;
  }
  throw new Error(unavailable);
}

export async function listApprovedActivityMedia() {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return await convex.query(api.adminReads.approvedActivityMedia, {});
  throw new Error(unavailable);
}

export async function getActivityReview(kind: ActivityKind, id: string) {
  await requireStaffCapability("content:publish");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.activityReview, { kind, revisionId: id });
    const parsed = z.object({ revision_id: z.string().uuid(), entity_id: z.string().uuid(), revision_version: z.number().int().positive(), state: z.string(), evidence: z.array(z.object({ kind: z.string(), scope: z.string().nullable(), summary: z.string(), reference: z.string().nullable(), status: z.string().nullable(), approved_at: z.string().nullable(), matches_current_revision: z.boolean() })) }).safeParse(data);
    if (!parsed.success) throw new Error(unavailable);
    return parsed.data;
  }
  throw new Error(unavailable);
}

export async function readPublicActivityForAdmin(kind: ActivityKind, entityId: string) {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const result = await convex.query(api.adminReads.publishedActivityForAdmin, { kind, id: entityId });
    if (!result) return null;
    const data = result as { publicVersion: number; payload: unknown };
    const parsed = kind === "event" ? validateEventPayload(data.payload) : validateNoticePayload(data.payload);
    return parsed.success ? { publicVersion: data.publicVersion, payload: parsed.data } : null;
  }
  throw new Error(unavailable);
}

export function safeRpcMessage(error: RpcResult["error"]) {
  if (error?.code === "42501") return "Your active staff access or sign-in session is no longer valid. Sign in again.";
  if (error?.code === "40001" || error?.code === "23505") return "This content changed or its slug is in use. Reload the list before continuing.";
  if (error?.code === "22023" || error?.code === "23514") return error.message?.slice(0, 240) ?? "Required publication fields need attention.";
  if (error?.code === "P0002") return "This revision could not be found. Reload the editorial list.";
  return unavailable;
}
