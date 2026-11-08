import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { isPublicIndexingEnabled } from "@/lib/seo/indexing";

export { isPublicIndexingEnabled } from "@/lib/seo/indexing";

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const origin = getSiteOrigin();
  return {
    title,
    description,
    alternates: origin ? { canonical: new URL(path, origin).toString() } : undefined,
    robots: { index: isPublicIndexingEnabled(), follow: true },
  };
}
