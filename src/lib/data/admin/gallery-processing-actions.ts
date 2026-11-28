"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../convex/_generated/api";
import { GalleryImageRejected, prepareGalleryImage } from "@/lib/media/prepare-gallery-image";
import { MAX_GALLERY_ORIGINAL_BYTES } from "@/lib/domain/gallery-upload";

export async function processGalleryUpload(formData: FormData) {
  await requireStaffCapability("content:draft");
  const assetId = z.uuid().safeParse(formData.get("assetId"));
  let result = "missing";
  if (assetId.success) {
    const client = await getAuthenticatedConvexServerClient();
    if (client) {
      let processingId: string | null = null;
      try {
        const claim = await client.mutation(api.gallery.beginProcessing, { assetId: assetId.data });
        result = claim.state;
        if (claim.state === "claimed" && claim.processingId && claim.originalUrl && claim.mimeType && claim.byteSize) {
          processingId = claim.processingId;
          const response = await fetch(claim.originalUrl, { cache: "no-store", redirect: "error" });
          if (!response.ok) throw new Error("original_missing");
          const bytes = Buffer.from(await response.arrayBuffer());
          if (bytes.byteLength > MAX_GALLERY_ORIGINAL_BYTES || bytes.byteLength !== claim.byteSize) throw new GalleryImageRejected("Original size differs from its reservation.");
          const image = await prepareGalleryImage(bytes, claim.mimeType);
          const tickets = await client.mutation(api.gallery.derivativeUploadTickets, { assetId: assetId.data, processingId });
          const variants = [];
          for (const variant of image.variants) {
            const ticket = tickets.find((item) => item.name === variant.name);
            if (!ticket) throw new Error("variant_ticket_missing");
            const uploaded = await fetch(ticket.uploadUrl, { method: "POST", headers: { "Content-Type": "image/webp" }, body: Buffer.from(variant.data) });
            if (!uploaded.ok) throw new Error("variant_upload_failed");
            const body: unknown = await uploaded.json();
            const storageId = body && typeof body === "object" && "storageId" in body && typeof body.storageId === "string" ? body.storageId : null;
            if (!storageId) throw new Error("variant_storage_id_missing");
            variants.push({ name: variant.name, storageId, sha256: variant.details.sha256, width: variant.details.width, height: variant.details.height, size: variant.details.size });
          }
          const saved = await client.mutation(api.gallery.finishProcessing, { assetId: assetId.data, processingId, original: image.original, variants: variants as never });
          result = saved ? "ready" : "unknown";
        }
      } catch (error) {
        if (processingId) {
          try {
            const rejected = error instanceof GalleryImageRejected;
            const saved = await client.mutation(api.gallery.failProcessing, { assetId: assetId.data, processingId, rejected });
            result = saved ? rejected ? "rejected" : "failed" : "unknown";
          } catch { result = "unknown"; }
        } else result = "unknown";
      }
    } else result = "unavailable";
  }
  redirect(`/admin/media?result=${encodeURIComponent(result)}`);
}
