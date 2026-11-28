import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

const publicPages = ["/", "/about", "/clubs", "/events", "/notices", "/achievements", "/gallery", "/contact", "/privacy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  if (!isPublicIndexingEnabled() || !origin) return [];

  const sections = publicPages.map(path => ({ url: new URL(path, origin).toString() }));
  const client = getSupabasePublicClient();
  if (!client) return sections;

  try {
    const [clubs, events, notices, achievements] = await Promise.all([
      client.from("clubs").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("events").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("notices").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("achievements").select("slug,updated_at").eq("publication_state", "published").eq("is_archived", false).order("slug"),
    ]);
    const routes = [
      { base: "clubs", result: clubs },
      { base: "events", result: events },
      { base: "notices", result: notices },
      { base: "achievements", result: achievements },
    ];
    return [
      ...sections,
      ...routes.flatMap(({ base, result }) => {
        if (result.error || !result.data) return [];
        return result.data.flatMap(({ slug, updated_at }) => {
          if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return [];
          const updated = updated_at ? new Date(updated_at) : null;
          const url = new URL(`/${base}/${slug}`, origin).toString();
          return [{ url, ...(updated && !Number.isNaN(updated.valueOf()) ? { lastModified: updated } : {}) }];
        });
      }),
    ];
  } catch {
    return sections;
  }
}
