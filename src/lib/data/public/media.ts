import "server-only";
import { cache } from "react";
import { z } from "zod";
import { api } from "../../../../convex/_generated/api";
import { safeConvexQuery } from "@/lib/convex/server";

export type PublishedPhoto = { title: string; src: string; alt: string; caption: string | null };

export async function getPublishedPhoto(id: string | null, { category, variant = "medium" }: {
  category?: "achievement";
  variant?: "small" | "medium";
} = {}): Promise<PublishedPhoto | null> {
  const assetId = z.uuid().safeParse(id);
  if (!assetId.success) return null;
  const data = await safeConvexQuery((client) => client.query(api.public.photo, { id: assetId.data, variant, category }));
  if (!data) return null;

  return {
    title: data.title,
    src: `/media/${data.id}/${variant}`,
    alt: data.is_decorative ? "" : data.alt_text ?? "",
    caption: data.caption,
  };
}

export const getPublicLogoSource = cache(async (id: string | null | undefined) => {
  if (!id) return null;
  return (await getPublishedPhoto(id, { variant: "small" }))?.src ?? null;
});
