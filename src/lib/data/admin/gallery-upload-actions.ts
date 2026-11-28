"use server";

import { requireStaffCapability } from "@/lib/auth/staff-context";
import { GalleryRegistrationSchema, GalleryUploadTicketSchema } from "@/lib/domain/gallery-upload";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function registerGalleryUpload(input: unknown) {
  await requireStaffCapability("content:draft");
  const registration = GalleryRegistrationSchema.safeParse(input);
  if (!registration.success) return { error: "Check the photo type, size and required fields." };

  const client = await getSupabaseServerClient();
  if (!client) return { error: "Gallery storage is unavailable." };

  const { requestId, title, caption, altText, category, sourceNote, mimeType, byteSize } = registration.data;
  const { data, error } = await client.rpc("editor_register_gallery_upload", {
    p_request_id: requestId, p_title: title, p_caption: caption ?? "", p_alt_text: altText,
    p_category: category, p_source_note: sourceNote, p_mime_type: mimeType, p_byte_size: byteSize,
  });
  if (error?.code === "54000") return { error: "You have reached the gallery upload or storage limit. Contact the site administrator." };
  if (error?.code === "22023") return { error: "This upload reservation has expired. Choose the file again and retry." };

  const ticket = GalleryUploadTicketSchema.safeParse(data);
  if (error || !ticket.success) return { error: "The photo could not be registered. Try again." };
  return { ticket: ticket.data };
}
