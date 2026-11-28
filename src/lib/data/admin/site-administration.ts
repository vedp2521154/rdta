import "server-only";

import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { SiteContentSchema } from "@/lib/domain/site-settings";
import { getSupabaseServerClient } from "@/lib/supabase/server";

type RpcResult = { data: unknown; error: { code?: string; message?: string } | null };
type RpcClient = { rpc(name: string, args?: Record<string, unknown>): Promise<RpcResult> };
const fail = "Protected administration data is unavailable. Refresh the page and try again.";

const AdminClubSchema = z.object({
  entity_id: z.string().uuid(), name: z.string().max(160), locality: z.string().nullable(), slug: z.string().nullable(),
  public_version: z.number().int().nonnegative(), publication_state: z.enum(["published", "unpublished"]),
  club_state: z.enum(["active", "inactive"]).nullable(), is_archived: z.boolean(), open_revision_id: z.string().uuid().nullable(),
  open_revision_state: z.enum(["draft", "submitted", "rejected", "published", "superseded"]).nullable(),
  last_verified_on: z.string().nullable(), verification_overdue: z.boolean(), updated_at: z.string(),
});
export type AdminClub = z.infer<typeof AdminClubSchema>;

export async function listAdminClubs(query: string, page: number, pageSize = 20) {
  await requireStaffCapability("content:draft");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(fail);
  const { data, error } = await (client as unknown as RpcClient).rpc("editor_list_admin_clubs", {
    p_query: query.trim().slice(0, 100), p_page: page, p_page_size: pageSize,
  });
  const parsed = z.object({ items: z.array(AdminClubSchema), totalCount: z.number().int().nonnegative(), page: z.number().int().positive(), pageSize: z.number().int().positive() }).safeParse(data);
  if (error || !parsed.success) throw new Error(fail);
  return parsed.data;
}

export async function getAdminDashboardSummary() {
  await requireStaffCapability("dashboard:access");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(fail);
  const { data, error } = await (client as unknown as RpcClient).rpc("admin_dashboard_summary", {});
  const parsed = z.object({ submitted_revisions: z.number().int().nonnegative(), verification_overdue: z.number().int().nonnegative(), unpublished_or_inactive: z.number().int().nonnegative() }).safeParse(data);
  if (error || !parsed.success) throw new Error(fail);
  return parsed.data;
}

const LocalitySchema = z.object({ id: z.string().uuid(), label: z.string().min(1).max(120), slug: z.string().min(1).max(100), enabled: z.boolean(), updated_at: z.string(), club_count: z.number().int().nonnegative() });
export type AdminLocality = z.infer<typeof LocalitySchema>;

export async function listAdminLocalities(query = "", page = 1) {
  await requireStaffCapability("settings:manage");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(fail);
  const { data, error } = await (client as unknown as RpcClient).rpc("admin_list_localities", { p_query: query.trim().slice(0, 100), p_page: page, p_page_size: 30 });
  const parsed = z.object({ items: z.array(LocalitySchema), totalCount: z.number().int().nonnegative(), page: z.number().int().positive(), pageSize: z.number().int().positive() }).safeParse(data);
  if (error || !parsed.success) throw new Error(fail);
  return parsed.data;
}

const SettingsRevisionSchema = z.object({
  id: z.string().uuid(), revision_number: z.number().int().positive(), revision_version: z.number().int().positive(),
  base_public_version: z.number().int().nonnegative(), state: z.enum(["draft", "submitted"]), content: z.unknown(), updated_at: z.string(),
});
export type SiteSettingsState = {
  entityId: string | null; publicVersion: number; liveContent: ReturnType<typeof SiteContentSchema.parse> | null;
  revision: (z.infer<typeof SettingsRevisionSchema> & { content: ReturnType<typeof SiteContentSchema.parse> }) | null;
};

export async function getSiteSettingsState(): Promise<SiteSettingsState> {
  await requireStaffCapability("settings:manage");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(fail);
  const { data, error } = await (client as unknown as RpcClient).rpc("admin_read_site_settings", {});
  const raw = z.object({ entity_id: z.string().uuid().nullable(), public_version: z.number().int().nonnegative(), live_content: z.unknown().nullable(), revision: SettingsRevisionSchema.nullable() }).safeParse(data);
  if (error || !raw.success) throw new Error(fail);
  const live = raw.data.live_content === null ? null : SiteContentSchema.safeParse(raw.data.live_content);
  const current = raw.data.revision === null ? null : SettingsRevisionSchema.safeParse(raw.data.revision);
  if ((live && !live.success) || (current && !current.success)) throw new Error(fail);
  const revisionContent = current?.success ? SiteContentSchema.safeParse(current.data.content) : null;
  if (revisionContent && !revisionContent.success) throw new Error(fail);
  return {
    entityId: raw.data.entity_id,
    publicVersion: raw.data.public_version,
    liveContent: live?.success ? live.data : null,
    revision: current?.success && revisionContent?.success ? { ...current.data, content: revisionContent.data } : null,
  };
}

export async function listApprovedBrandAssets() {
  await requireStaffCapability("settings:manage");
  const client = await getSupabaseServerClient();
  if (!client) throw new Error(fail);
  const { data, error } = await client.from("media_assets").select("id,title,category")
    .eq("publication_state", "published").eq("is_archived", false).contains("available_variants", ["small"])
    .order("title").order("id").limit(100);
  if (error || !data) throw new Error(fail);
  return data.filter((row) => z.string().uuid().safeParse(row.id).success && typeof row.title === "string")
    .map((row) => ({ id: row.id, title: row.title, category: row.category }));
}
