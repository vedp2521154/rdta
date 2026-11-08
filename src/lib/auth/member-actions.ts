"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeVisitorReturnPath, visitorAuthCallbackUrl } from "@/lib/auth/return-path";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type MemberAuthState =
  | { status: "sent"; message: string; email: string; returnTo: string }
  | { status: "error"; message: string; email?: string; returnTo: string }
  | null;

const EmailSchema = z.email().trim().max(254);
const CodeSchema = z.string().trim().regex(/^\d{6,8}$/);

export async function requestMemberCodeAction(_state: MemberAuthState, formData: FormData): Promise<MemberAuthState> {
  const email = EmailSchema.safeParse(formData.get("email"));
  const returnTo = safeVisitorReturnPath(String(formData.get("returnTo") ?? "/member"));
  if (!email.success) return { status: "error", message: "Enter a valid email address.", returnTo };

  const redirectTo = visitorAuthCallbackUrl(returnTo);
  const client = await getSupabaseServerClient();
  if (!client || !redirectTo) {
    return { status: "error", message: "Visitor sign-in is not configured yet. Contact the site maintainer.", email: email.data, returnTo };
  }

  // Supabase owns delivery and provider-side abuse limits. Never log the email or provider response.
  const { error } = await client.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: true, emailRedirectTo: redirectTo },
  });
  if (error) {
    return {
      status: "error",
      message: "Sign-in instructions could not be sent. Visitor accounts or email delivery may need to be enabled; wait before trying again.",
      email: email.data,
      returnTo,
    };
  }

  return {
    status: "sent",
    message: "If this address is eligible, check your inbox. Depending on the configured email template, Supabase may send a one-time code or a secure sign-in link.",
    email: email.data,
    returnTo,
  };
}

export async function verifyMemberCodeAction(_state: MemberAuthState, formData: FormData): Promise<MemberAuthState> {
  const email = EmailSchema.safeParse(formData.get("email"));
  const token = CodeSchema.safeParse(formData.get("code"));
  const returnTo = safeVisitorReturnPath(String(formData.get("returnTo") ?? "/member"));
  if (!email.success || !token.success) {
    return { status: "error", message: "Enter the email address and the 6–8 digit code from your message.", email: email.success ? email.data : undefined, returnTo };
  }

  const client = await getSupabaseServerClient();
  if (!client) return { status: "error", message: "Visitor sign-in is not configured yet. Contact the site maintainer.", email: email.data, returnTo };

  const { error } = await client.auth.verifyOtp({ email: email.data, token: token.data, type: "email" });
  if (error) return { status: "error", message: "That code is invalid or expired. Request fresh sign-in instructions and try again.", email: email.data, returnTo };
  redirect(returnTo);
}

export async function signOutMemberAction() {
  const client = await getSupabaseServerClient();
  if (client) await client.auth.signOut({ scope: "local" });
  redirect("/member/sign-in");
}
