import "server-only";

import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateClubPayload, type ClubRevisionPayload } from "@/lib/domain/club-revisions";
import { api } from "../../../../convex/_generated/api";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";

const RevisionSchema = z.object({
  id: z.string().uuid(), entity_id: z.string().uuid(), revision_number: z.number().int().positive(),
  revision_version: z.number().int().positive(), state: z.enum(["draft", "submitted", "rejected", "published", "superseded"]),
  name: z.string().max(160), slug: z.string().max(100), base_public_version: z.number().int().nonnegative(),
  current_public_version: z.number().int().nonnegative(), created_at: z.string(), updated_at: z.string(),
  submitted_at: z.string().nullable().optional(), rejection_reason: z.string().nullable().optional(), approval_state: z.boolean(),
});
export type ClubRevisionSummary = z.infer<typeof RevisionSchema>;

export type ClubRevision = {
  id: string; entity_id: string; payload: ClubRevisionPayload; fact_owner_recorded: boolean; locality: string | null;
  revision_number: number; revision_version: number; state: ClubRevisionSummary["state"];
  base_public_version: number; current_public_version: number; created_at: string; updated_at: string;
  submitted_at: string | null; rejection_reason: string | null; approval_state: boolean;
};

type RpcResult = { data: unknown; error: { message?: string; code?: string } | null };
const privateError = "Editorial information is unavailable. Refresh the page and try again.";

export async function listClubRevisions(): Promise<ClubRevisionSummary[]> {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.listClubRevisions, {});
    const parsed = z.array(RevisionSchema).safeParse(data);
    if (!parsed.success) throw new Error(privateError);
    return parsed.data;
  }
  throw new Error(privateError);
}

export async function getClubRevision(id: string): Promise<ClubRevision> {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const row = await convex.query(api.adminReads.clubRevision, { revisionId: id });
    if (!row || typeof row !== "object") throw new Error(privateError);
    const data = row as Record<string, unknown>;
    const payload = validateClubPayload(data.payload);
    const parsed = z.object({
      id: z.string().uuid(), entity_id: z.string().uuid(), fact_owner_recorded: z.boolean(), locality: z.string().nullable(),
      revision_number: z.number().int().positive(), revision_version: z.number().int().positive(),
      state: z.enum(["draft", "submitted", "rejected", "published", "superseded"]),
      base_public_version: z.number().int().nonnegative(), current_public_version: z.number().int().nonnegative(),
      created_at: z.string(), updated_at: z.string(), submitted_at: z.string().nullable(),
      rejection_reason: z.string().nullable(), approval_state: z.boolean(),
    }).safeParse(data);
    if (!payload.success || !parsed.success) throw new Error(privateError);
    return { ...parsed.data, payload: payload.data };
  }
  throw new Error(privateError);
}

export async function listEnabledLocalities() {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return await convex.query(api.adminReads.enabledAdminLocalities, {});
  throw new Error(privateError);
}

export async function listApprovedClubMedia() {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return await convex.query(api.adminReads.approvedClubMedia, {});
  throw new Error(privateError);
}

export async function getPublishedClubForRevision(id: string) {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const result = await convex.query(api.adminReads.publishedClub, { id });
    if (!result) return null;
    const data = result as { id: string; public_version: number; locality: string; payload: unknown };
    const payload = validateClubPayload(data.payload);
    return payload.success ? { id: data.id, public_version: data.public_version, locality: data.locality, payload: payload.data } : null;
  }
  throw new Error(privateError);
}

export async function listPublishedClubChoices() {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return await convex.query(api.adminReads.publishedClubChoices, {});
  throw new Error(privateError);
}

export async function getAdminClubReview(id: string) {
  await requireStaffCapability("content:publish");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.clubReview, { revisionId: id });
    const parsed = z.object({ revision_id: z.string().uuid(), entity_id: z.string().uuid(), revision_version: z.number().int().positive(), state: z.string(), fact_owner: z.string().nullable(), evidence: z.array(z.object({ kind: z.string(), scope: z.string(), summary: z.string(), reference: z.string().nullable(), notes: z.string().nullable(), status: z.string().nullable(), approved_at: z.string().nullable(), matches_current_revision: z.boolean() })) }).safeParse(data);
    if (!parsed.success) throw new Error(privateError);
    return parsed.data;
  }
  throw new Error(privateError);
}

export async function listPublishedClubsForAdmin() {
  await requireStaffCapability("content:publish");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return await convex.query(api.adminReads.publishedClubsForAdmin, {});
  throw new Error(privateError);
}

export function getRpcError(error: RpcResult["error"]): string {
  if (error?.code === "40001" || error?.code === "23505") return "This revision changed or another draft is already open. Reload current content before continuing.";
  if (error?.code === "42501") return "Your active staff access or sign-in session is no longer valid. Sign in again.";
  if (error?.code === "23514" || error?.code === "22023") return error.message?.slice(0, 240) ?? "The content needs more information before it can be submitted.";
  if (error?.code === "P0002") return "This revision could not be found. Reload the editorial list.";
  return privateError;
}

export function isClubPayload(value: unknown): value is ClubRevisionPayload {
  return validateClubPayload(value).success;
}
