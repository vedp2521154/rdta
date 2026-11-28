"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../convex/_generated/api";

const StaffChangeSchema = z.object({
  userId: z.string().min(1).max(100),
  role: z.enum(["editor", "admin"]),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
  displayName: z.string().trim().min(2).max(120).optional(),
});

export async function changeStaffAccessAction(formData: FormData) {
  await requireStaffCapability("staff:manage");
  const displayName = formData.get("displayName");
  const parsed = StaffChangeSchema.safeParse({
    userId: formData.get("userId"), role: formData.get("role"), isActive: formData.get("isActive"),
    displayName: typeof displayName === "string" ? displayName : undefined,
  });
  if (!parsed.success) redirect("/admin/staff?result=invalid");
  const client = await getAuthenticatedConvexServerClient();
  if (!client) redirect("/admin/staff?result=unavailable");
  try {
    await client.mutation(api.staff.setStaffAccess, {
      userId: parsed.data.userId as never,
      role: parsed.data.role,
      isActive: parsed.data.isActive,
      ...(parsed.data.displayName ? { displayName: parsed.data.displayName } : {}),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("last_active_admin")) redirect("/admin/staff?result=last-admin");
    if (message.includes("staff_account_not_found")) redirect("/admin/staff?result=not-found");
    if (message.includes("cannot_change_own_access")) redirect("/admin/staff?result=self-change");
    redirect("/admin/staff?result=failed");
  }
  revalidatePath("/admin/staff");
  redirect("/admin/staff?result=updated");
}
