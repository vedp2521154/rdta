"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { GALLERY_DERIVATIVE_BUCKET, GALLERY_IMAGE_TYPES, GALLERY_ORIGINAL_BUCKET, MAX_GALLERY_ORIGINAL_BYTES } from "@/lib/domain/gallery-upload";
import { GalleryImageRejected, GALLERY_VARIANT_DIMENSIONS, prepareGalleryImage } from "@/lib/media/prepare-gallery-image";
import { getSupabaseMediaClient } from "@/lib/supabase/media-server";

const claimSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("claimed"), processingId: z.uuid(), originalPath: z.string(), mimeType: z.enum(GALLERY_IMAGE_TYPES),
    byteSize: z.number().int().positive().max(MAX_GALLERY_ORIGINAL_BYTES) }),
  z.object({ state: z.enum(["ready", "rejected", "busy"]) }),
]);

async function readOriginal(stream: ReadableStream<Uint8Array>, expectedSize: number) {
  const reader = stream.getReader();
  const buffer = Buffer.allocUnsafe(expectedSize);
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > expectedSize) throw new GalleryImageRejected("Original differs from the registered file size.");
      buffer.set(value, offset);
      offset += value.byteLength;
    }
    if (offset !== expectedSize) throw new GalleryImageRejected("Original differs from the registered file size.");
    return buffer;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

async function process(assetId: string, uploaderId: string) {
  const client = getSupabaseMediaClient();
  if (!client) return "unavailable";
  const claim = await client.rpc("claim_gallery_processing", { p_asset_id: assetId, p_uploader_id: uploaderId });
  if (claim.error) return "unavailable";

  const parsed = claimSchema.safeParse(claim.data);
  if (!parsed.success) return "missing";
  const ticket = parsed.data;
  if (ticket.state !== "claimed") return ticket.state;
  if (ticket.originalPath !== `${assetId}/original`) return "unavailable";

  const attempt = { p_asset_id: assetId, p_processing_id: ticket.processingId };
  const derivatives = client.storage.from(GALLERY_DERIVATIVE_BUCKET);
  const pathPrefix = `${assetId}/processed/${ticket.processingId}/`;
  try {
    const original = await client.storage.from(GALLERY_ORIGINAL_BUCKET).download(ticket.originalPath).asStream();
    if (original.error || !original.data) throw new Error("Private original could not be read.");
    const image = await prepareGalleryImage(await readOriginal(original.data, ticket.byteSize), ticket.mimeType);
    for (const variant of image.variants) {
      const stored = await derivatives.upload(`${pathPrefix}${variant.name}.webp`, variant.data, { contentType: "image/webp", upsert: false });
      if (stored.error) throw new Error("Could not store a private variant.");
    }
    const finished = await client.rpc("finish_gallery_processing", {
      ...attempt, p_original_sha256: image.original.sha256, p_width: image.original.width, p_height: image.original.height,
      p_variants: Object.fromEntries(image.variants.map(variant => [variant.name, variant.details])),
    });
    if (finished.error || !finished.data) throw new Error("Could not record the processed variants.");
    return "ready";
  } catch (error) {
    const rejected = error instanceof GalleryImageRejected;
    const state = await client.rpc("fail_gallery_processing", { ...attempt, p_rejected: rejected });
    // Only remove files after the DB confirms this attempt failed. A successful finalization can outlive its response.
    if (state.data === true && !state.error) {
      await derivatives.remove(Object.keys(GALLERY_VARIANT_DIMENSIONS).map(name => `${pathPrefix}${name}.webp`)).catch(() => undefined);
      return rejected ? "rejected" : "failed";
    }
    return "unknown";
  }
}

export async function processGalleryUpload(formData: FormData) {
  const { identity } = await requireStaffCapability("content:draft");
  const assetId = z.uuid().safeParse(formData.get("assetId"));
  let result = "missing";
  if (assetId.success) {
    try { result = await process(assetId.data.toLowerCase(), identity.userId); } catch { result = "unknown"; }
  }
  redirect(`/admin/media?result=${result}`);
}
