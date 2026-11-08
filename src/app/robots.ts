import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  if (!isPublicIndexingEnabled() || !origin) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/auth/", "/member/"],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
