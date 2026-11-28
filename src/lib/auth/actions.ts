"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { authCallbackUrl, safeReturnPath } from "@/lib/auth/return-path";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type FormState = { error?: string; notice?: string } | null;

const EmailSchema = z.email().trim().max(254);
const PasswordSchema = z.string().min(12).max(128);

export async function signInAction(_state: FormState, formData: FormData): Promise<FormState> {
  const email = EmailSchema.safeParse(formData.get("email"));
  const password = z.string().min(1).max(128).safeParse(formData.get("password"));
  const returnTo = safeReturnPath(String(formData.get("returnTo") ?? "/admin"));
  if (!email.success || !password.success) return { error: "Enter a valid email address and password." };

  const client = await getSupabaseServerClient();
  if (!client) return { error: "Staff sign-in is not configured. Contact the site maintainer." };
  const { error } = await client.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) return { error: "Sign-in failed. Check your details or contact the site administrator." };

  const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel === "aal2") redirect(returnTo);
  redirect(`/admin/mfa?returnTo=${encodeURIComponent(returnTo)}`);
}

export async function requestRecoveryAction(_state: FormState, formData: FormData): Promise<FormState> {
  const email = EmailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const redirectTo = authCallbackUrl("/admin/recovery");
  const client = await getSupabaseServerClient();
  if (!client || !redirectTo) return { error: "Password recovery is not configured. Contact the site maintainer." };

  const { error } = await client.auth.resetPasswordForEmail(email.data, { redirectTo });
  if (error) {
    if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
      return { error: "Supabase is temporarily limiting recovery emails. Wait at least 60 minutes before trying again." };
    }

    // Keep account identifiers and provider error text out of application logs.
    console.warn("Staff password recovery email request failed", { status: error.status, code: error.code });
    return { error: "The email service could not send recovery instructions. Check the Supabase Auth email settings or try again later." };
  }
  return { notice: "If this account is eligible, recovery instructions have been sent." };
}

export async function setPasswordAction(_state: FormState, formData: FormData): Promise<FormState> {
  const password = PasswordSchema.safeParse(formData.get("password"));
  const confirmation = z.string().max(128).safeParse(formData.get("confirmation"));
  if (!password.success || !confirmation.success) return { error: "Use a password with at least 12 characters." };
  if (password.data !== confirmation.data) return { error: "The passwords do not match." };

  const client = await getSupabaseServerClient();
  if (!client) return { error: "Password setup is not configured. Contact the site maintainer." };
  const { data: claimsData, error: claimsError } = await client.auth.getClaims();
  if (claimsError || typeof claimsData?.claims?.sub !== "string") {
    return { error: "This setup link is missing or expired. Request a new invitation or recovery link." };
  }

  const { error } = await client.auth.updateUser({ password: password.data });
  if (error?.code === "insufficient_aal") {
    redirect(`/admin/mfa?returnTo=${encodeURIComponent("/admin/recovery")}`);
  }
  if (error) {
    console.warn("Staff password update failed", { status: error.status, code: error.code });
    return { error: "The password could not be updated. Request a new recovery link if this continues." };
  }
  redirect("/admin/mfa");
}

export async function signOutAction() {
  const client = await getSupabaseServerClient();
  if (client) await client.auth.signOut();
  redirect("/admin/login");
}

const StaffChangeSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["editor", "admin"]),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export async function changeStaffAccessAction(formData: FormData) {
  await requireStaffCapability("staff:manage");
  const parsed = StaffChangeSchema.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
    isActive: formData.get("isActive"),
  });
  if (!parsed.success) redirect("/admin/staff?result=invalid");

  const client = await getSupabaseServerClient();
  if (!client) redirect("/admin/staff?result=unavailable");
  const rpc = client as unknown as RpcClient;
  const { error } = await rpc.rpc("admin_change_staff_access", {
    p_user_id: parsed.data.userId,
    p_role: parsed.data.role,
    p_is_active: parsed.data.isActive,
  });

  if (error?.code === "23514") redirect("/admin/staff?result=last-admin");
  if (error?.code === "P0002") redirect("/admin/staff?result=not-found");
  if (error) redirect("/admin/staff?result=failed");

  revalidatePath("/admin/staff");
  redirect("/admin/staff?result=updated");
}

type RpcClient = {
  rpc(name: string, args?: Record<string, unknown>): Promise<{ error: { code?: string } | null }>;
};
