import "server-only";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateAchievement, type AchievementPayload } from "@/lib/domain/achievements";
import { getSupabaseServerClient } from "@/lib/supabase/server";

type Client = { rpc(name: string, args?: Record<string, unknown>): Promise<{ data: unknown; error: { code?: string; message?: string } | null }> };
const summarySchema = z.object({ id: z.string().uuid(), entity_id: z.string().uuid(), revision_number: z.number().int().positive(), revision_version: z.number().int().positive(), state: z.string(), title: z.string().nullable(), slug: z.string().nullable(), base_public_version: z.number().int().nonnegative(), current_public_version: z.number().int().nonnegative(), created_at: z.string(), updated_at: z.string(), submitted_at: z.string().nullable(), rejection_reason: z.string().nullable() });
export type AchievementRevisionSummary = z.infer<typeof summarySchema>;
export type AchievementRevision = AchievementRevisionSummary & { payload: AchievementPayload; publication_state: string | null; is_archived: boolean | null };
const fail = () => new Error("Achievement editing information is unavailable. Refresh and try again.");
async function clientFor(capability: "content:draft" | "content:publish" = "content:draft"): Promise<Client> {
  await requireStaffCapability(capability);
  const client = await getSupabaseServerClient();
  if (!client) throw fail();
  return client as unknown as Client;
}
export class AchievementRevisionNotFound extends Error {}

export async function listAchievementRevisions() {
  const client = await clientFor();
  const { data, error } = await client.rpc("editor_list_achievement_revisions");
  if (error || !Array.isArray(data)) throw fail();
  const parsed = z.array(summarySchema).safeParse(data);
  if (!parsed.success) throw fail();
  return parsed.data;
}

export async function getAchievementRevision(id: string) {
  const client = await clientFor();
  const { data, error } = await client.rpc("editor_read_achievement_revision", { p_revision_id: id });
  if (error?.code === "P0002" || (!error && data === null)) throw new AchievementRevisionNotFound("Revision not found");
  if (error || !data || typeof data !== "object") throw fail();
  const row = data as Record<string, unknown>;
  const payload = validateAchievement(row.payload);
  const summary = summarySchema.safeParse(row);
  if (!payload.success || !summary.success) throw fail();
  return { ...summary.data, payload: payload.data, publication_state: typeof row.publication_state === "string" ? row.publication_state : null, is_archived: typeof row.is_archived === "boolean" ? row.is_archived : null } satisfies AchievementRevision;
}

export async function readPublishedAchievementForAdmin(id: string) {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw fail();
  const { data, error } = await client.from("achievements").select("id,title,slug,subject_type,approved_subject_name,event_name,date_precision,event_date,event_year,venue,category,result,description,media_id,public_version")
    .eq("id", id).eq("publication_state", "published").maybeSingle();
  if (error) throw fail();
  if (!data) return null;
  const { id: entityId, public_version: publicVersion, ...fields } = data;
  const payload = validateAchievement({ kind: "achievement", schema_version: 1, ...fields });
  return payload.success ? { entityId, publicVersion, payload: payload.data } : null;
}

export async function listAchievementPhotos() {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.from("media_assets").select("id,title")
    .eq("category", "achievement").eq("publication_state", "published").eq("is_archived", false)
    .contains("available_variants", ["medium"]).order("title").order("id");
  return error ? null : data;
}

export async function getAchievementReview(id: string) {
  const client = await clientFor("content:publish");
  const { data, error } = await client.rpc("admin_read_achievement_review", { p_revision_id: id });
  if (error || !data || typeof data !== "object") throw fail();
  const parsed = z.object({ revision_id: z.string().uuid(), entity_id: z.string().uuid(), revision_version: z.number().int().positive(), state: z.string(), evidence: z.array(z.object({ kind: z.string(), scope: z.string().nullable(), summary: z.string(), reference: z.string().nullable(), status: z.string().nullable(), approved_at: z.string().nullable(), matches_current_revision: z.boolean() })) }).safeParse(data);
  if (!parsed.success) throw fail();
  return parsed.data;
}

export type { AchievementPayload };
