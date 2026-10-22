import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { getSupabasePublicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const client = getSupabasePublicClient();
  if (!origin || !client) return [];
  try {
    const [clubs, events, notices] = await Promise.all([
      client.from("clubs").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("events").select("slug,updated_at").eq("publication_state", "published").order("slug"),
      client.from("notices").select("slug,updated_at").eq("publication_state", "published").order("slug"),
    ]);
    if (clubs.error || events.error || notices.error || !clubs.data || !events.data || !notices.data) return [];
    const routes = [
      ...clubs.data.map(row=>({base:"clubs",...row})),
      ...events.data.map(row=>({base:"events",...row})),
      ...notices.data.map(row=>({base:"notices",...row})),
    ];
    return [
      {url:`${origin}/events`}, {url:`${origin}/notices`},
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
