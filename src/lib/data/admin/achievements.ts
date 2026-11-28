import "server-only";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateAchievement, type AchievementPayload } from "@/lib/domain/achievements";
import { api } from "../../../../convex/_generated/api";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";

const summarySchema = z.object({ id: z.string().uuid(), entity_id: z.string().uuid(), revision_number: z.number().int().positive(), revision_version: z.number().int().positive(), state: z.string(), title: z.string().nullable(), slug: z.string().nullable(), base_public_version: z.number().int().nonnegative(), current_public_version: z.number().int().nonnegative(), created_at: z.string(), updated_at: z.string(), submitted_at: z.string().nullable(), rejection_reason: z.string().nullable() });
export type AchievementRevisionSummary = z.infer<typeof summarySchema>;
export type AchievementRevision = AchievementRevisionSummary & { payload: AchievementPayload; publication_state: string | null; is_archived: boolean | null };
const fail = () => new Error("Achievement editing information is unavailable. Refresh and try again.");
export class AchievementRevisionNotFound extends Error {}

export async function listAchievementRevisions() {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.listAchievementRevisions, {});
    const parsed = z.array(summarySchema).safeParse(data);
    if (!parsed.success) throw fail();
    return parsed.data;
  }
  throw fail();
}

export async function getAchievementRevision(id: string) {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.achievementRevision, { revisionId: id });
    if (!data) throw new AchievementRevisionNotFound("Revision not found");
    const row = data as Record<string, unknown>;
    const payload = validateAchievement(row.payload);
    const summary = summarySchema.safeParse(row);
    if (!payload.success || !summary.success) throw fail();
    return { ...summary.data, payload: payload.data, publication_state: typeof row.publication_state === "string" ? row.publication_state : null, is_archived: typeof row.is_archived === "boolean" ? row.is_archived : null } satisfies AchievementRevision;
  }
  throw fail();
}

export async function readPublishedAchievementForAdmin(id: string) {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.publishedAchievement, { id });
    if (!data) return null;
    const result = data as { entityId: string; publicVersion: number; payload: unknown };
    const payload = validateAchievement(result.payload);
    return payload.success ? { entityId: result.entityId, publicVersion: result.publicVersion, payload: payload.data } : null;
  }
  throw fail();
}

export async function listAchievementPhotos() {
  await requireStaffCapability("content:draft");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return await convex.query(api.adminReads.achievementPhotos, {});
  throw fail();
}

export async function getAchievementReview(id: string) {
  await requireStaffCapability("content:publish");
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.adminReads.achievementReview, { revisionId: id });
    const parsed = z.object({ revision_id: z.string().uuid(), entity_id: z.string().uuid(), revision_version: z.number().int().positive(), state: z.string(), evidence: z.array(z.object({ kind: z.string(), scope: z.string().nullable(), summary: z.string(), reference: z.string().nullable(), status: z.string().nullable(), approved_at: z.string().nullable(), matches_current_revision: z.boolean() })) }).safeParse(data);
    if (!parsed.success) throw fail();
    return parsed.data;
  }
  throw fail();
}

export type { AchievementPayload };
