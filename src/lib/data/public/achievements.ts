import "server-only";
import { z } from "zod";
import { api } from "../../../../convex/_generated/api";
import { safeConvexQuery } from "@/lib/convex/server";
import { cachePublicRead } from "@/lib/data/public/cache";

const PublicAchievementSchema = z.object({
  id: z.string().uuid(), title: z.string(), slug: z.string(), subject_type: z.enum(["association", "team", "individual"]), approved_subject_name: z.string().nullable(),
  event_name: z.string(), date_precision: z.enum(["exact", "year_only"]), event_date: z.string().nullable(), event_year: z.number().nullable(),
  venue: z.string().nullable(), category: z.string(), result: z.string(), description: z.string().nullable(), media_id: z.string().uuid().nullable(),
  is_archived: z.boolean(), publication_state: z.literal("published"), public_version: z.number().int(), updated_at: z.string(),
});
export type PublicAchievement = z.infer<typeof PublicAchievementSchema>;
export type AchievementPage = { status: "available"; items: PublicAchievement[]; page: number; pageSize: number; totalCount: number; categories: string[]; years: number[] } | { status: "unavailable" };
export type AchievementDetail = { status: "found"; item: PublicAchievement } | { status: "missing" | "unavailable" };
async function loadPublicAchievementPage(requestedPage = 1, category = "", search = "", year?: number): Promise<AchievementPage> {
  const pageSize = 12;
  const page = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(10000, requestedPage)) : 1;
  let usedLegacyFilterFallback = false;
  let raw = await safeConvexQuery((client) => client.query(api.public.achievements, { category: category ? category.slice(0, 120) : undefined, search: search ? search.slice(0, 100) : undefined, year, page, pageSize }));
  if (!raw && (search.trim() || year !== undefined)) {
    // Keep filtering available while a connected Convex deployment is catching up with this query revision.
    raw = await safeConvexQuery(async (client) => {
      const pageSize = 24;
      const first = await client.query(api.public.achievements, { category: category ? category.slice(0, 120) : undefined, page: 1, pageSize });
      if (!first || typeof first !== "object" || !Array.isArray(first.items)) return undefined;
      const pageCount = Math.ceil(first.totalCount / pageSize);
      if (!Number.isInteger(pageCount) || pageCount > 100) return undefined;
      const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => client.query(api.public.achievements, { category: category ? category.slice(0, 120) : undefined, page: index + 2, pageSize })));
      if (rest.some((result) => !result || typeof result !== "object" || !Array.isArray(result.items))) return undefined;
      usedLegacyFilterFallback = true;
      return { ...first, items: [...first.items, ...rest.flatMap((result) => result?.items ?? [])] };
    });
  }
  if (!raw || typeof raw !== "object") return { status: "unavailable" };
  const parsed = z.array(PublicAchievementSchema).safeParse(raw.items);
  if (!parsed.success) return { status: "unavailable" };
  const metadata = z.object({ page: z.number().int().positive(), pageSize: z.number().int().positive().max(24), totalCount: z.number().int().nonnegative(), categories: z.array(z.string()), years: z.array(z.number().int().positive()).optional() }).safeParse(raw);
  if (!metadata.success || (!usedLegacyFilterFallback && (metadata.data.page !== page || metadata.data.pageSize !== pageSize))) return { status: "unavailable" };
  const years = metadata.data.years ?? [...new Set(parsed.data.map((item) => Number(item.event_year ?? item.event_date?.slice(0, 4) ?? 0)).filter((value) => Number.isInteger(value) && value > 0))].sort((a, b) => b - a);
  const filteredItems = usedLegacyFilterFallback ? parsed.data.filter((item) => {
    const itemYear = Number(item.event_year ?? item.event_date?.slice(0, 4) ?? 0);
    const text = [item.title, item.approved_subject_name, item.event_name, item.category, item.result].filter(Boolean).join(" ").toLocaleLowerCase("en");
    return (year === undefined || itemYear === year) && (!search.trim() || text.includes(search.trim().toLocaleLowerCase("en")));
  }) : parsed.data;
  const pageItems = usedLegacyFilterFallback ? filteredItems.slice((page - 1) * pageSize, page * pageSize) : filteredItems;
  return { status: "available", items: pageItems, page, pageSize, totalCount: usedLegacyFilterFallback ? filteredItems.length : metadata.data.totalCount, categories: metadata.data.categories, years };
}

const cachedPublicAchievementPage = cachePublicRead("public-achievement-page-v2", loadPublicAchievementPage, 30);

export async function getPublicAchievementPage(requestedPage = 1, category = "", search = "", year?: number): Promise<AchievementPage> {
  // Filtered requests are free-form query parameters; leave them uncached.
  return category.trim() || search.trim() || year !== undefined
    ? loadPublicAchievementPage(requestedPage, category, search, year)
    : cachedPublicAchievementPage(requestedPage, "", "", undefined);
}

export const getPublicAchievement = cachePublicRead("public-achievement-detail-v1", async (slug: string): Promise<AchievementDetail> => {
  const data = await safeConvexQuery((client) => client.query(api.public.achievements, { slug }));
  if (data === undefined) return { status: "unavailable" };
  if (!data) return { status: "missing" };
  const parsed = PublicAchievementSchema.safeParse(data);
  return parsed.success ? { status: "found", item: parsed.data } : { status: "unavailable" };
}, 30);
