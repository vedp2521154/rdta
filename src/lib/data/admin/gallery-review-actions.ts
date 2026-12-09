"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { invalidatePublicContentCache } from "@/lib/data/public/cache";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../convex/_generated/api";

const noteSchema = z.string().trim().min(1).max(1000);

export async function approveGalleryMedia(formData: FormData) {
  await requireStaffCapability("content:publish");
  const asset = z.uuid().safeParse(formData.get("assetId"));
  const attempt = z.uuid().safeParse(formData.get("processingId"));
  const note = noteSchema.safeParse(formData.get("note"));
  if (!asset.success || !attempt.success || !note.success) redirect("/admin/media/review?result=invalid");
  const client = await getAuthenticatedConvexServerClient();
  if (!client) redirect("/admin/media/review?result=unavailable");
  let success = false;
  try { success = await client.mutation(api.gallery.approve, { assetId: asset.data, processingId: attempt.data, permissionNote: note.data }); } catch { /* handled as unavailable */ }
  if (!success) redirect("/admin/media/review?result=changed");
  invalidatePublicContentCache(); revalidatePath("/gallery"); revalidatePath("/"); revalidatePath("/sitemap.xml");
  redirect("/admin/media/review?status=published&result=published");
}

export async function withdrawGalleryMedia(formData: FormData) {
  await requireStaffCapability("content:publish");
  const asset = z.uuid().safeParse(formData.get("assetId"));
  const version = z.coerce.number().int().positive().max(2147483647).safeParse(formData.get("publicVersion"));
  const note = noteSchema.safeParse(formData.get("note"));
  if (!asset.success || !version.success || !note.success) redirect("/admin/media/review?status=published&result=invalid");
  const client = await getAuthenticatedConvexServerClient();
  if (!client) redirect("/admin/media/review?status=published&result=unavailable");
  let success = false;
  try { success = await client.mutation(api.gallery.withdraw, { assetId: asset.data, publicVersion: version.data, reason: note.data }); } catch { /* handled as unavailable */ }
  if (!success) redirect("/admin/media/review?status=published&result=changed");
  invalidatePublicContentCache(); revalidatePath("/(public)", "layout"); revalidatePath("/sitemap.xml");
  redirect("/admin/media/review?status=published&result=withdrawn");
}

export async function setGalleryMediaVisibility(formData: FormData) {
  await requireStaffCapability("content:publish");
  const asset = z.uuid().safeParse(formData.get("assetId"));
  const version = z.coerce.number().int().positive().max(2147483647).safeParse(formData.get("publicVersion"));
  const visible = z.enum(["true", "false"]).transform(value => value === "true").safeParse(formData.get("visible"));
  const note = noteSchema.safeParse(formData.get("note"));
  if (!asset.success || !version.success || !visible.success || !note.success) redirect("/admin/media/review?status=published&result=invalid");
  const client = await getAuthenticatedConvexServerClient();
  if (!client) redirect("/admin/media/review?status=published&result=unavailable");
  let success = false;
  try { success = await client.mutation(api.gallery.setGalleryVisibility, { assetId: asset.data, publicVersion: version.data, visible: visible.data, reason: note.data }); } catch { /* handled as unavailable */ }
  if (!success) redirect("/admin/media/review?status=published&result=changed");
  invalidatePublicContentCache(); revalidatePath("/gallery"); revalidatePath("/");
  redirect(`/admin/media/review?status=published&result=${visible.data ? "gallery-visible" : "gallery-hidden"}`);
}
