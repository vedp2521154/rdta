import type { Metadata } from "next";
import Link from "next/link";
import { MemberAuthPage } from "@/components/auth/member-auth-page";
import { MemberSignInForm } from "@/components/auth/member-sign-in-form";
import { safeVisitorReturnPath } from "@/lib/auth/return-path";
import { getMemberIdentity } from "@/lib/auth/member-identity";

export const metadata: Metadata = { title: "Visitor sign in", robots: { index: false, follow: false } };

export default async function MemberSignInPage({ searchParams }: { searchParams: Promise<{ returnTo?: string; notice?: string; startOver?: string }> }) {
  const params = await searchParams;
  const identity = await getMemberIdentity();
  if (identity) return <MemberAuthPage title="Visitor sign in"><p className="form-message" data-kind="success" role="status">You are signed in. <Link href={safeVisitorReturnPath(params.returnTo)}>Continue to the visitor area</Link>.</p></MemberAuthPage>;
  const returnTo = safeVisitorReturnPath(params.returnTo);

  return (
    <MemberAuthPage title="Sign in to the visitor area">
      {params.notice === "expired" && <p className="form-message" data-kind="error" role="alert">That sign-in link or code expired or was already used. Request fresh instructions.</p>}
      {params.notice === "session" && <p className="form-message" data-kind="warning" role="status">Your session ended. Sign in again to continue.</p>}
      {params.notice === "access" && <p className="form-message" data-kind="error" role="alert">This account does not currently have access to that visitor-only content.</p>}
      <p>Enter your email address to request visitor sign-in instructions. Staff access is separate and always requires an invited account plus MFA.</p>
      <MemberSignInForm key={params.startOver ?? "initial"} returnTo={returnTo} />
      <p className="staff-subtle">Association staff: <Link href="/admin/login">staff sign in</Link>.</p>
    </MemberAuthPage>
  );
}
