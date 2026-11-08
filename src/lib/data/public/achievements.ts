import "server-only";
import { z } from "zod";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { cachePublicRead } from "@/lib/data/public/cache";

const PublicAchievementSchema = z.object({
  id: z.string().uuid(), title: z.string(), slug: z.string(), subject_type: z.enum(["association", "team", "individual"]), approved_subject_name: z.string().nullable(),
  event_name: z.string(), date_precision: z.enum(["exact", "year_only"]), event_date: z.string().nullable(), event_year: z.number().nullable(),
  venue: z.string().nullable(), category: z.string(), result: z.string(), description: z.string().nullable(), media_id: z.string().uuid().nullable(),
  is_archived: z.boolean(), publication_state: z.literal("published"), public_version: z.number().int(), updated_at: z.string(),
});
export type PublicAchievement = z.infer<typeof PublicAchievementSchema>;
export type AchievementPage = { status: "available"; items: PublicAchievement[]; page: number; pageSize: number; totalCount: number; categories: string[] } | { status: "unavailable" };
export type AchievementDetail = { status: "found"; item: PublicAchievement } | { status: "missing" | "unavailable" };
const columns = "id,title,slug,subject_type,approved_subject_name,event_name,date_precision,event_date,event_year,venue,category,result,description,media_id,is_archived,publication_state,public_version,updated_at";

async function loadPublicAchievementPage(requestedPage = 1, category = ""): Promise<AchievementPage> {
  const client = getSupabasePublicClient();
  if (!client) return { status: "unavailable" };
  const pageSize = 12;
  const page = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(10000, requestedPage)) : 1;
  const result = await (client as unknown as { rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: { message?: string } | null }> })
    .rpc("search_public_achievements", { p_category: category ? category.slice(0, 120) : null, p_page: page, p_page_size: pageSize });
  if (result.error || !result.data || typeof result.data !== "object") return { status: "unavailable" };
  const raw = result.data as Record<string, unknown>;
  const parsed = z.array(PublicAchievementSchema).safeParse(raw.items);
  if (!parsed.success) return { status: "unavailable" };
  const metadata = z.object({ page: z.number().int().positive(), pageSize: z.number().int().positive().max(24), totalCount: z.number().int().nonnegative(), categories: z.array(z.string()) }).safeParse(raw);
  if (!metadata.success || metadata.data.page !== page || metadata.data.pageSize !== pageSize) return { status: "unavailable" };
  return { status: "available", items: parsed.data, page, pageSize, totalCount: metadata.data.totalCount, categories: metadata.data.categories };
}

const cachedPublicAchievementPage = cachePublicRead("public-achievement-page-v1", loadPublicAchievementPage, 30);

export async function getPublicAchievementPage(requestedPage = 1, category = ""): Promise<AchievementPage> {
  // Categories are free-form query parameters; leave those requests uncached.
  return category.trim() ? loadPublicAchievementPage(requestedPage, category) : cachedPublicAchievementPage(requestedPage, "");
}

export const getPublicAchievement = cachePublicRead("public-achievement-detail-v1", async (slug: string): Promise<AchievementDetail> => {
  const client = getSupabasePublicClient();
  if (!client) return { status: "unavailable" };
  const { data, error } = await client.from("achievements").select(columns).eq("publication_state", "published").eq("slug", slug).maybeSingle();
  if (error) return { status: "unavailable" };
  if (!data) return { status: "missing" };
  const parsed = PublicAchievementSchema.safeParse(data);
  return parsed.success ? { status: "found", item: parsed.data } : { status: "unavailable" };
}, 30);
