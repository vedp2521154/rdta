"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { invalidatePublicContentCache } from "@/lib/data/public/cache";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const noteSchema = z.string().trim().min(1).max(1000);
const reviewVersion = z.coerce.number().int().min(1).max(2147483647);

export async function approveGalleryMedia(formData: FormData) {
  await requireStaffCapability("content:publish");
  const asset = z.uuid().safeParse(formData.get("assetId"));
  const attempt = z.uuid().safeParse(formData.get("processingId"));
  const note = noteSchema.safeParse(formData.get("note"));
  if (!asset.success || !attempt.success || !note.success) redirect("/admin/media/review?result=invalid");

  const client = await getSupabaseServerClient();
  const result = await client?.rpc("admin_approve_gallery_media", {
    p_asset_id: asset.data, p_processing_id: attempt.data, p_permission_note: note.data,
  });
  if (!result || result.error) redirect("/admin/media/review?result=unavailable");
  if (!result.data) redirect("/admin/media/review?result=changed");

  invalidatePublicContentCache();
  revalidatePath("/gallery");
  redirect("/admin/media/review?status=published&result=published");
}

export async function withdrawGalleryMedia(formData: FormData) {
  await requireStaffCapability("content:publish");
  const asset = z.uuid().safeParse(formData.get("assetId"));
  const version = reviewVersion.safeParse(formData.get("publicVersion"));
  const note = noteSchema.safeParse(formData.get("note"));
  if (!asset.success || !version.success || !note.success) redirect("/admin/media/review?status=published&result=invalid");

  const client = await getSupabaseServerClient();
  const result = await client?.rpc("admin_withdraw_gallery_media", {
    p_asset_id: asset.data, p_public_version: version.data, p_reason: note.data,
  });
  if (!result || result.error) redirect("/admin/media/review?status=published&result=unavailable");
  if (!result.data) redirect("/admin/media/review?status=published&result=changed");

  invalidatePublicContentCache();
  revalidatePath("/(public)", "layout");
  redirect("/admin/media/review?status=published&result=withdrawn");
}
