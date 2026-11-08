"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authCallbackUrl } from "@/lib/auth/return-path";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getSupabaseAuthAdminClient } from "@/lib/supabase/auth-admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type StaffInvitationState = {
  error?: string;
  notice?: string;
  warning?: string;
} | null;

const InvitationSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.email().trim().max(254).transform((value) => value.toLowerCase()),
  role: z.enum(["editor", "admin"]),
});

export async function inviteStaffAction(
  _state: StaffInvitationState,
  formData: FormData,
): Promise<StaffInvitationState> {
  await requireStaffCapability("staff:manage");

  const parsed = InvitationSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    role: formData.get("role"),
  });
  if (!parsed.success) return { error: "Enter a name, valid email address and staff role." };

  const authAdmin = getSupabaseAuthAdminClient();
  const userClient = await getSupabaseServerClient();
  const redirectTo = authCallbackUrl("/admin/recovery");
  if (!authAdmin || !userClient || !redirectTo) {
    return { error: "Invitations are not configured. Ask the project owner to finish the secure server setup." };
  }

  const { data, error } = await authAdmin.auth.admin.inviteUserByEmail(parsed.data.email, { redirectTo });
  if (error || !data.user?.id) {
    if (error?.status === 429 || error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
      return { error: "Supabase is temporarily limiting invitation emails. Wait before trying again." };
    }
    // Do not log the submitted email, invite URL, token or provider message.
    console.warn("Staff invitation failed", { status: error?.status, code: error?.code });
    return { error: "The invitation could not be sent. Check email delivery and whether this account already exists." };
  }

  const { error: provisioningError } = await userClient.rpc("admin_provision_staff", {
    p_user_id: data.user.id,
    p_display_name: parsed.data.displayName,
    p_role: parsed.data.role,
  });

  if (provisioningError) {
    console.error("Invited Auth account could not be provisioned as staff", { code: provisioningError.code });
    return {
      warning: "An invitation may have been sent, but staff access was not completed. Do not invite again; ask the technical maintainer to reconcile the account.",
    };
  }

  revalidatePath("/admin/staff");
  return { notice: "Invitation sent and staff access recorded. The invitee must set their own password and complete authenticator setup before entering the dashboard." };
}
