"use server";

import { requireStaffCapability } from "@/lib/auth/staff-context";
import { GalleryRegistrationSchema, GalleryUploadTicketSchema } from "@/lib/domain/gallery-upload";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../convex/_generated/api";

export async function registerGalleryUpload(input: unknown) {
  await requireStaffCapability("content:draft");
  const registration = GalleryRegistrationSchema.safeParse(input);
  if (!registration.success) return { error: "Check the photo type, size and required fields." };
  const client = await getAuthenticatedConvexServerClient();
  if (!client) return { error: "Gallery storage is unavailable." };
  try {
    const ticket = await client.mutation(api.gallery.registerUpload, {
      requestId: registration.data.requestId, title: registration.data.title, caption: registration.data.caption,
      altText: registration.data.altText, category: registration.data.category, sourceNote: registration.data.sourceNote,
      mimeType: registration.data.mimeType, byteSize: registration.data.byteSize,
    });
    const parsed = GalleryUploadTicketSchema.safeParse(ticket);
    return parsed.success ? { ticket: parsed.data } : { error: "The photo could not be registered. Try again." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("limit_reached")) return { error: "You have reached the gallery upload or storage limit. Contact the site administrator." };
    if (message.includes("expired")) return { error: "This upload reservation has expired. Choose the file again and retry." };
    return { error: "The photo could not be registered. Try again." };
  }
}

export async function confirmGalleryUpload(assetId: string, storageId: string) {
  await requireStaffCapability("content:draft");
  const client = await getAuthenticatedConvexServerClient();
  if (!client) return { ok: false };
  try {
    await client.mutation(api.gallery.confirmUpload, { assetId, storageId: storageId as never });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
