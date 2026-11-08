import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth/auth-page";
import { LoginForm } from "@/components/auth/login-form";
import { signOutAction } from "@/lib/auth/actions";
import { getOwnStaffAccess, getVerifiedIdentity } from "@/lib/auth/staff-context";
import { safeReturnPath } from "@/lib/auth/return-path";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ returnTo?: string; notice?: string }> }) {
  const params = await searchParams;
  const [identity, configured] = await Promise.all([getVerifiedIdentity(), Promise.resolve(isSupabaseConfigured())]);
  const staff = identity ? await getOwnStaffAccess() : null;
  const returnTo = safeReturnPath(params.returnTo);

  return (
    <AuthPage title="Staff sign in">
      {!configured && <p className="form-message" data-kind="warning" role="status">Staff authentication is not configured. Add the local Supabase values as described in the project setup guide.</p>}
      {params.notice === "expired" && <p className="form-message" data-kind="error" role="alert">That invitation or recovery link is invalid, expired, or already used. Request a fresh link from the association administrator.</p>}
      {params.notice === "access" && <p className="form-message" data-kind="error" role="alert">This account does not currently have active staff access. Contact the association administrator.</p>}
      {identity && staff?.is_active && (
        <div className="form-message" data-kind="success" role="status">
          A staff session is already active. <Link href={identity.currentLevel === "aal2" ? "/admin" : "/admin/mfa"}>Continue to staff access</Link>.
          <form action={signOutAction} className="form-stack"><button className="button-secondary" type="submit">Sign out</button></form>
        </div>
      )}
      {identity && !staff && <p className="form-message" data-kind="warning" role="status">This signed-in account is not provisioned for staff access. Sign out or use an invited staff account.</p>}
      {configured && <LoginForm returnTo={returnTo} />}
      <p className="staff-subtle">Staff accounts are invitation-only. Public registration is not available.</p>
      {process.env.NODE_ENV === "development" && (
        <p className="staff-subtle">
          Need to preview the staff interface while account setup is pending?{" "}
          <Link href="/admin/preview">Open the read-only admin preview</Link>.
        </p>
      )}
    </AuthPage>
  );
}
