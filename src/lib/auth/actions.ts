"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../convex/_generated/api";

const StaffChangeSchema = z.object({
  userId: z.string().min(1).max(100),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
});

const AdminEmailSchema = z.string().trim().email().max(320).transform((value) => value.toLowerCase());
const InvitationIdSchema = z.string().regex(/^inv_[a-zA-Z0-9]+$/).max(100);

export async function inviteAdminAction(formData: FormData) {
  await requireStaffCapability("staff:manage");
  const parsedEmail = AdminEmailSchema.safeParse(formData.get("email"));
  if (!parsedEmail.success) redirect("/admin/staff?result=invalid-email");

  let result = "failed";
  try {
    const client = await clerkClient();
    const email = parsedEmail.data;
    const existingUsers = await client.users.getUserList({ emailAddress: [email], limit: 5 });
    const existing = existingUsers.data.find((user) => user.emailAddresses.some((address) => address.emailAddress.toLowerCase() === email));

    if (existing) {
      const matchedEmail = existing.emailAddresses.find((address) => address.emailAddress.toLowerCase() === email);
      if (matchedEmail?.verification?.status !== "verified") {
        result = "email-unverified";
      } else {
        const displayName = existing.fullName?.trim() || email;
        const convex = await getAuthenticatedConvexServerClient();
        if (!convex) {
          result = "unavailable";
        } else {
          await convex.mutation(api.staff.grantAdminToClerkAccount, { clerkUserId: existing.id, displayName });
          try {
            await client.users.updateUserMetadata(existing.id, { publicMetadata: { rdtaRole: "admin" } });
            result = "granted";
          } catch {
            result = "granted-warning";
          }
        }
      }
    } else {
      const pendingInvitations = await client.invitations.getInvitationList({ query: email, status: "pending", limit: 10 });
      const alreadyInvited = pendingInvitations.data.some((invitation) => invitation.emailAddress.toLowerCase() === email && invitation.publicMetadata?.rdtaRole === "admin");
      if (alreadyInvited) {
        result = "invite-exists";
      } else {
        const requestHeaders = await headers();
        const configuredOrigin = requestHeaders.get("origin") || process.env.SITE_URL?.trim() || "";
        let redirectUrl = "/admin/sign-up";
        if (configuredOrigin) {
          const origin = new URL(configuredOrigin);
          if (origin.protocol !== "https:" && origin.hostname !== "localhost" && origin.hostname !== "127.0.0.1") {
            result = "invalid-site-origin";
          } else {
            redirectUrl = new URL("/admin/sign-up", origin).toString();
          }
        }
        if (result !== "invalid-site-origin") {
          await client.invitations.createInvitation({
            emailAddress: email,
            expiresInDays: 7,
            redirectUrl,
            publicMetadata: { rdtaRole: "admin" },
          });
          result = "invited";
        }
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    result = message.toLowerCase().includes("invitation") || message.toLowerCase().includes("already exists") ? "invite-exists" : "failed";
  }

  revalidatePath("/admin/staff");
  redirect(`/admin/staff?result=${result}`);
}

export async function changeStaffAccessAction(formData: FormData) {
  const { staff } = await requireStaffCapability("staff:manage");
  const parsed = StaffChangeSchema.safeParse({ userId: formData.get("userId"), isActive: formData.get("isActive") });
  if (!parsed.success) redirect("/admin/staff?result=invalid");
  const client = await getAuthenticatedConvexServerClient();
  if (!client) redirect("/admin/staff?result=unavailable");

  try {
    const accessList = await client.query(api.staff.listStaffAccess, {});
    const target = accessList.find((member) => member.userId === parsed.data.userId);
    await client.mutation(api.staff.setStaffAccess, {
      userId: parsed.data.userId as never,
      role: "admin",
      isActive: parsed.data.isActive,
    });
    if (!parsed.data.isActive && target?.clerkUserId && target.clerkUserId !== staff.clerk_user_id) {
      try {
        const clerk = await clerkClient();
        await clerk.users.updateUserMetadata(target.clerkUserId, { publicMetadata: { rdtaRole: null } });
      } catch { /* Convex denies access immediately even if Clerk metadata cleanup is unavailable. */ }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("last_active_admin")) redirect("/admin/staff?result=last-admin");
    if (message.includes("staff_account_not_found")) redirect("/admin/staff?result=not-found");
    if (message.includes("cannot_change_own_access")) redirect("/admin/staff?result=self-change");
    redirect("/admin/staff?result=failed");
  }

  revalidatePath("/admin/staff");
  redirect(`/admin/staff?result=${parsed.data.isActive ? "reactivated" : "deactivated"}`);
}

export async function revokeAdminInvitationAction(formData: FormData) {
  await requireStaffCapability("staff:manage");
  const parsedId = InvitationIdSchema.safeParse(formData.get("invitationId"));
  if (!parsedId.success) redirect("/admin/staff?result=invalid");

  let result = "invite-not-found";
  try {
    const clerk = await clerkClient();
    const pending = await clerk.invitations.getInvitationList({ query: parsedId.data, status: "pending", limit: 5 });
    const invitation = pending.data.find((item) => item.id === parsedId.data && item.publicMetadata?.rdtaRole === "admin");
    if (invitation) {
      await clerk.invitations.revokeInvitation(invitation.id);
      result = "invite-revoked";
    }
  } catch { result = "failed"; }

  revalidatePath("/admin/staff");
  redirect(`/admin/staff?result=${result}`);
}
