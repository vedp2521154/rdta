import "server-only";

import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateClubPayload, type ClubRevisionPayload } from "@/lib/domain/club-revisions";
import { getSupabaseServerClient } from "@/lib/supabase/server";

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
type RpcClient = { rpc(name: string, args?: Record<string, unknown>): Promise<RpcResult> };
const privateError = "Editorial information is unavailable. Refresh the page and try again.";

export async function listClubRevisions(): Promise<ClubRevisionSummary[]> {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await (client as unknown as RpcClient).rpc("editor_list_club_revisions", {});
  if (error || !Array.isArray(data)) throw new Error(privateError);
  const parsed = z.array(RevisionSchema).safeParse(data);
  if (!parsed.success) throw new Error(privateError);
  return parsed.data;
}

export async function getClubRevision(id: string): Promise<ClubRevision> {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await (client as unknown as RpcClient).rpc("editor_read_club_revision", { p_revision_id: id });
  if (error || !data || typeof data !== "object") throw new Error(privateError);
  const row = data as Record<string, unknown>;
  const payload = validateClubPayload(row.payload);
  if (!payload.success) throw new Error(privateError);
  const parsed = z.object({
    id: z.string().uuid(), entity_id: z.string().uuid(), fact_owner_recorded: z.boolean(), locality: z.string().nullable(),
    revision_number: z.number().int().positive(), revision_version: z.number().int().positive(),
    state: z.enum(["draft", "submitted", "rejected", "published", "superseded"]),
    base_public_version: z.number().int().nonnegative(), current_public_version: z.number().int().nonnegative(),
    created_at: z.string(), updated_at: z.string(), submitted_at: z.string().nullable(),
    rejection_reason: z.string().nullable(), approval_state: z.boolean(),
  }).safeParse({ ...row, payload: undefined });
  if (!parsed.success) throw new Error(privateError);
  return { ...parsed.data, payload: payload.data };
}

export async function listEnabledLocalities() {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await client.from("localities").select("id,label").eq("enabled", true).order("label");
  if (error || !data) throw new Error(privateError);
  return data.filter((row) => z.string().uuid().safeParse(row.id).success && typeof row.label === "string").map((row) => ({ id: row.id, label: row.label }));
}

export async function listApprovedClubMedia() {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await client.from("media_assets").select("id,title,category")
    .eq("publication_state", "published").eq("is_archived", false).contains("available_variants", ["medium"])
    .order("title").order("id").limit(100);
  if (error || !data) throw new Error(privateError);
  return data.filter((row) => z.string().uuid().safeParse(row.id).success && typeof row.title === "string")
    .map((row) => ({ id: row.id, title: row.title, category: row.category }));
}

export async function getPublishedClubForRevision(id: string) {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await client.from("clubs")
    .select("id,public_version,name,slug,locality_id,address,phone_e164,whatsapp_e164,email_public,directions_url,description,joining_instructions,schedule,eligibility_text,coach_summary,cover_media_id,club_state,last_verified_on")
    .eq("id", id).eq("publication_state", "published").maybeSingle();
  if (error || !data) return null;
  const locality = await client.from("localities").select("label").eq("id", data.locality_id).maybeSingle();
  if (locality.error || !locality.data) return null;
  const fields = Object.fromEntries(Object.entries(data).filter(([key]) => key !== "id" && key !== "public_version"));
  const payload = validateClubPayload({ kind: "club", schema_version: 1, ...fields });
  if (!payload.success) return null;
  return { id: data.id, public_version: data.public_version, locality: locality.data.label, payload: payload.data };
}

export async function listPublishedClubChoices() {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await client.from("clubs").select("id,name,slug,public_version")
    .eq("publication_state", "published").eq("is_archived", false).order("name");
  if (error || !data) throw new Error(privateError);
  return data;
}

export async function getAdminClubReview(id: string) {
  await requireStaffCapability("content:publish");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await (client as unknown as RpcClient).rpc("admin_read_club_review", { p_revision_id: id });
  if (error || !data || typeof data !== "object") throw new Error(privateError);
  const parsed = z.object({ revision_id: z.string().uuid(), entity_id: z.string().uuid(), revision_version: z.number().int().positive(), state: z.string(), fact_owner: z.string().nullable(), evidence: z.array(z.object({ kind: z.string(), scope: z.string(), summary: z.string(), reference: z.string().nullable(), notes: z.string().nullable(), status: z.string().nullable(), approved_at: z.string().nullable(), matches_current_revision: z.boolean() })) }).safeParse(data);
  if (!parsed.success) throw new Error(privateError);
  return parsed.data;
}

export async function listPublishedClubsForAdmin() {
  await requireStaffCapability("content:publish");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(privateError);
  const { data, error } = await client.from("clubs").select("id,name,slug,public_version,publication_state,is_archived,club_state")
    .eq("publication_state", "published").order("name");
  if (error || !data) throw new Error(privateError);
  return data;
}

export function getRpcError(error: RpcResult["error"]): string {
  if (error?.code === "40001" || error?.code === "23505") return "This revision changed or another draft is already open. Reload current content before continuing.";
  if (error?.code === "42501") return "Your active staff access or MFA verification is no longer valid. Sign in again.";
  if (error?.code === "23514" || error?.code === "22023") return error.message?.slice(0, 240) ?? "The content needs more information before it can be submitted.";
  if (error?.code === "P0002") return "This revision could not be found. Reload the editorial list.";
  return privateError;
}

export function isClubPayload(value: unknown): value is ClubRevisionPayload {
  return validateClubPayload(value).success;
}
