import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

const appearance = {
  variables: { colorPrimary: "#0e648c", borderRadius: "10px", fontFamily: "inherit" },
  elements: {
    rootBox: { width: "100%" },
    card: { boxShadow: "none", border: "0", backgroundColor: "transparent", padding: "0" },
    headerTitle: { display: "none" },
    headerSubtitle: { display: "none" },
  },
};

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const params = await searchParams;
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
  return (
    <AuthPage title="Staff sign in">
      {params.notice === "signedout" && <p className="form-message" data-kind="success" role="status">You have been signed out.</p>}
      {params.notice === "expired" && <p className="form-message" data-kind="error" role="alert">Your sign-in session expired. Please sign in again.</p>}
      {params.notice === "access" && <p className="form-message" data-kind="error" role="alert">This account does not currently have active staff access. Contact an RDTA administrator.</p>}
      {params.notice === "legacy-link" && <p className="form-message" data-kind="warning" role="status">This is an older sign-in link. Use the current Clerk sign-in below.</p>}
      {!configured ? (
        <p className="form-message" data-kind="warning" role="status">Clerk is not configured for this local app yet. Add the development Clerk keys to the ignored <code>.env.local</code> file, then restart the website.</p>
      ) : (
        <Suspense fallback={<p className="staff-subtle">Loading secure sign-in…</p>}>
          <SignIn
            appearance={appearance}
            forceRedirectUrl="/admin/setup"
            path="/admin/login"
            routing="path"
          />
        </Suspense>
      )}
      <p className="staff-subtle">Administrator access is invitation-only. Public account creation is disabled.</p>
    </AuthPage>
  );
}
