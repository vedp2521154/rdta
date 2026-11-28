import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { api } from "../../convex/_generated/api";
import { getConvexServerClient } from "@/lib/convex/server";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

const publicPages = ["/", "/about", "/clubs", "/events", "/notices", "/achievements", "/gallery", "/contact", "/privacy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  if (!isPublicIndexingEnabled() || !origin) return [];

  const sections = publicPages.map(path => ({ url: new URL(path, origin).toString() }));
  const client = getConvexServerClient();
  if (!client) return sections;

  try {
    const entries = await client.query(api.public.sitemapEntries, {});
    const routes = [
      { base: "clubs", rows: entries.clubs },
      { base: "events", rows: entries.events },
      { base: "notices", rows: entries.notices },
      { base: "achievements", rows: entries.achievements },
    ];
    return [
      ...sections,
      ...routes.flatMap(({ base, rows }) => {
        return rows.flatMap(({ slug, updatedAt }) => {
          if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return [];
          const updated = updatedAt ? new Date(updatedAt) : null;
          const url = new URL(`/${base}/${slug}`, origin).toString();
          return [{ url, ...(updated && !Number.isNaN(updated.valueOf()) ? { lastModified: updated } : {}) }];
        });
      }),
    ];
  } catch {
    return sections;
  }
}
