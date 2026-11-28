import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { AuthPage } from "@/components/auth/auth-page";
import { ConvexPasskeyLoginForm } from "@/components/auth/convex-passkey-login-form";
import { getOwnStaffAccess, getVerifiedIdentity } from "@/lib/auth/staff-context";
import { safeReturnPath } from "@/lib/auth/return-path";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ returnTo?: string; notice?: string }> }) {
  const params = await searchParams;
  const returnTo = safeReturnPath(params.returnTo);
  const identity = await getVerifiedIdentity();
  const staff = identity ? await getOwnStaffAccess() : null;
  if (identity && staff?.is_active) redirect(returnTo);
  const configured = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  return (
    <AuthPage title="Staff passkey sign in">
      {!configured && <p className="form-message" data-kind="warning" role="status">Convex sign-in is not configured. Set NEXT_PUBLIC_CONVEX_URL and restart the website.</p>}
      {params.notice === "signedout" && <p className="form-message" data-kind="success" role="status">You have been signed out.</p>}
      {params.notice === "expired" && <p className="form-message" data-kind="error" role="alert">That sign-in session expired. Start again with your passkey.</p>}
      {params.notice === "access" && <p className="form-message" data-kind="error" role="alert">This account does not currently have active staff access. Contact the association administrator.</p>}
      {identity && !staff && <p className="form-message" data-kind="warning" role="status">This passkey account has no active staff role. If you are the first administrator, complete the one-time setup below; otherwise ask an administrator to grant access.</p>}
      {configured && <ConvexPasskeyLoginForm initiallySignedIn={Boolean(identity)} returnTo={returnTo} />}
      <p className="staff-subtle">Staff login uses a username and device passkey. Public registration cannot grant staff privileges. <Link href="/admin/preview">Read-only dashboard preview</Link>.</p>
    </AuthPage>
  );
}
