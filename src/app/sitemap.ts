import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const client = getSupabasePublicClient();
  if (!isPublicIndexingEnabled() || !origin || !client) return [];
  try {
    const [clubs, events, notices, achievements] = await Promise.all([
      client.from("clubs").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("events").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("notices").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("achievements").select("slug,updated_at").eq("publication_state", "published").eq("is_archived", false).order("slug"),
    ]);
    if (clubs.error || events.error || notices.error || achievements.error || !clubs.data || !events.data || !notices.data || !achievements.data) return [];
    const routes = [
      ...clubs.data.map(row=>({base:"clubs",...row})),
      ...events.data.map(row=>({base:"events",...row})),
      ...notices.data.map(row=>({base:"notices",...row})),
      ...achievements.data.map(row=>({base:"achievements",...row})),
    ];
    return [
      {url:`${origin}/events`}, {url:`${origin}/notices`}, {url:`${origin}/achievements`},
      ...routes.flatMap((row) => {
        if (typeof row.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) return [];
        const lastModified = row.updated_at ? new Date(row.updated_at) : null;
        return [{url:`${origin}/${row.base}/${encodeURIComponent(row.slug)}`,...(lastModified&&!Number.isNaN(lastModified.valueOf())?{lastModified}:{})}];
      }),
    ];
  } catch {
    return [];
  }
}
