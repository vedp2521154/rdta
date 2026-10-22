import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/auth/return-path";

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const origin = getSiteOrigin();
  return {
    title,
    description,
    alternates: origin ? { canonical: new URL(path, origin).toString() } : undefined,
    robots: { index: false, follow: true },
  };
}
