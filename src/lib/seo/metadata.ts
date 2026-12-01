import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { isPublicIndexingEnabled } from "@/lib/seo/indexing";

export { isPublicIndexingEnabled } from "@/lib/seo/indexing";

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const origin = getSiteOrigin();
  const canonical = origin ? new URL(path, origin).toString() : undefined;
  const fullTitle = `${title} | Ranchi District Taekwondo Association`;
  const socialImage = "/images/rdta/archive/02-team-ceremony.webp";
  return {
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    robots: { index: isPublicIndexingEnabled(), follow: true },
    openGraph: {
      type: "website",
      siteName: "Ranchi District Taekwondo Association",
      title: fullTitle,
      description,
      ...(canonical ? { url: canonical } : {}),
      locale: "en_IN",
      images: [{ url: socialImage, alt: "Taekwondo students and coaches at an RDTA gathering" }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [socialImage],
    },
  };
}
