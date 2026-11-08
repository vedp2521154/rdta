import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth/auth-page";
import { MfaFlow } from "@/components/auth/mfa-flow";
import { signOutAction } from "@/lib/auth/actions";
import { getOwnStaffAccess, getVerifiedIdentity } from "@/lib/auth/staff-context";
import { safeReturnPath } from "@/lib/auth/return-path";

export const metadata: Metadata = { title: "Staff authenticator", robots: { index: false, follow: false } };

export default async function AdminMfaPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const params = await searchParams;
  const identity = await getVerifiedIdentity();
  const staff = identity ? await getOwnStaffAccess() : null;

  return (
    <AuthPage backHref="/admin/login" backLabel="Back to staff sign in" title="Authenticator verification">
      {!identity && <p className="form-message" data-kind="warning" role="status">Sign in with an invited staff account first. Use the link above to return to staff sign in.</p>}
      {identity && !staff?.is_active && <p className="form-message" data-kind="error" role="alert">This account does not have active staff access. Use the link above to return to staff sign in.</p>}
      {identity && staff?.is_active && identity.currentLevel === "aal2" && <p className="form-message" data-kind="success" role="status">Your authenticator is verified. <Link href={safeReturnPath(params.returnTo)}>Continue</Link>.</p>}
      {identity && staff?.is_active && identity.currentLevel !== "aal2" && <MfaFlow returnTo={safeReturnPath(params.returnTo)} />}
      {identity && <form action={signOutAction}><button className="button-secondary" type="submit">Sign out</button></form>}
    </AuthPage>
  );
}
