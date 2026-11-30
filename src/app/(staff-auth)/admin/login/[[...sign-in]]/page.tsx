import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

const appearance = {
  variables: {
    colorPrimary: "#155d88",
    colorBackground: "#ffffff",
    colorForeground: "#15324b",
    colorMuted: "#f3f6f9",
    colorMutedForeground: "#60758a",
    colorBorder: "#d7e1e9",
    borderRadius: "12px",
    fontFamily: "inherit",
    fontSize: "0.94rem",
    spacing: "0.9rem",
  },
  options: {
    elevation: "flush" as const,
    socialButtonsVariant: "blockButton" as const,
    unsafe_disableDevelopmentModeWarnings: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_") ?? false,
  },
  elements: {
    rootBox: { width: "100%" },
    card: { boxShadow: "none", border: "0", backgroundColor: "transparent", padding: "0" },
    socialButtonsBlockButton: {
      minHeight: "3.25rem",
      border: "1px solid #d7e1e9",
      borderRadius: "12px",
      backgroundColor: "#ffffff",
      boxShadow: "0 1px 2px rgb(21 50 75 / 5%)",
    },
    socialButtonsBlockButtonText: { color: "#15324b", fontWeight: 650 },
    headerTitle: { display: "none" },
    headerSubtitle: { display: "none" },
  },
};

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const params = await searchParams;
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
  return (
    <AuthPage
      description="Continue with the Google account linked to your administrator invitation."
      title="Staff sign in"
      variant="sign-in"
    >
      {params.notice === "signedout" && <p className="form-message" data-kind="success" role="status">You have been signed out.</p>}
      {params.notice === "expired" && <p className="form-message" data-kind="error" role="alert">Your sign-in session expired. Please sign in again.</p>}
      {params.notice === "access" && <p className="form-message" data-kind="error" role="alert">This account does not currently have active staff access. Contact an RDTA administrator.</p>}
      {params.notice === "legacy-link" && <p className="form-message" data-kind="warning" role="status">This is an older sign-in link. Use the current Clerk sign-in below.</p>}
      {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_") && (
        <p className="auth-development-note" role="status">Development environment · preview only</p>
      )}
      {!configured ? (
        <p className="form-message" data-kind="warning" role="status">Clerk is not configured for this local app yet. Add the development Clerk keys to the ignored <code>.env.local</code> file, then restart the website.</p>
      ) : (
        <Suspense fallback={<p className="staff-subtle">Loading secure sign-in…</p>}>
          <div className="auth-clerk">
            <SignIn
              appearance={appearance}
              forceRedirectUrl="/admin/setup"
              path="/admin/login"
              routing="path"
            />
          </div>
        </Suspense>
      )}
      <p className="staff-subtle auth-access-note">Only invited administrators can access the dashboard. Public registration is disabled.</p>
    </AuthPage>
  );
}
