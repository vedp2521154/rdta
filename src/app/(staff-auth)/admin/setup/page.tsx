import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";
import { ClerkSignOut } from "@/components/auth/clerk-sign-out";
import { getVerifiedIdentity } from "@/lib/auth/staff-context";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../../convex/_generated/api";

export const metadata: Metadata = { title: "Administrator access", robots: { index: false, follow: false } };

export default async function AdminSetupPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const params = await searchParams;
  const identity = await getVerifiedIdentity();
  if (!identity) redirect("/admin/login");

  const convex = await getAuthenticatedConvexServerClient();
  let unavailable = !convex;
  let access: { role: "editor" | "admin" | null; isActive: boolean } | null = null;
  let invitationError = false;

  if (convex) {
    try {
      access = await convex.query(api.staff.myAccess, {});
    } catch {
      unavailable = true;
    }
  }

  if (access?.role === "admin" && access.isActive) redirect("/admin");
  if (convex && !unavailable) {
    const session = await auth();
    const claims = session.sessionClaims as Record<string, unknown> | null;
    if (claims?.rdta_role === "admin") {
      let provisioned = false;
      try {
        await convex.mutation(api.staff.provisionInvitedAdmin, {});
        provisioned = true;
      } catch {
        invitationError = true;
      }
      if (provisioned) redirect("/admin");
    }
  }

  const revoked = access?.role === "admin" && !access.isActive;

  return (
    <AuthPage title="Administrator access">
      {params.notice === "access" && <p className="form-message" data-kind="warning" role="status">This signed-in account does not have active administrator access.</p>}
      {!convex && <p className="form-message" data-kind="warning" role="status">Administrator access is temporarily unavailable. Check the Convex connection and retry.</p>}
      {invitationError && <p className="form-message" data-kind="error" role="alert">This invitation could not be verified or this admin account has been disabled. Ask an active administrator to check the email address and invite status.</p>}
      {!unavailable && !invitationError && <p className="intro-copy">Only an email address invited by an active RDTA administrator can access the dashboard. If you should be an administrator, ask them to add your exact email address.</p>}
      {revoked && <p className="form-message" data-kind="error" role="alert">Administrator access to this account has been deactivated.</p>}
      <ClerkSignOut />
    </AuthPage>
  );
}
