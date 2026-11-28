import "server-only";
import { cache } from "react";
import { z } from "zod";
import { getSupabasePublicClient } from "@/lib/supabase/public";

export type PublishedPhoto = { title: string; src: string; alt: string; caption: string | null };

export async function getPublishedPhoto(id: string | null, { category, variant = "medium" }: {
  category?: "achievement";
  variant?: "small" | "medium";
} = {}): Promise<PublishedPhoto | null> {
  const client = getSupabasePublicClient();
  const assetId = z.uuid().safeParse(id);
  if (!client || !assetId.success) return null;

  const query = client.from("media_assets").select("id,title,alt_text,is_decorative,caption")
    .eq("id", assetId.data).eq("publication_state", "published").eq("is_archived", false)
    .contains("available_variants", [variant]);
  if (category) query.eq("category", category);

  const { data, error } = await query.maybeSingle();
  if (error || !data || (!data.is_decorative && !data.alt_text?.trim())) return null;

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
