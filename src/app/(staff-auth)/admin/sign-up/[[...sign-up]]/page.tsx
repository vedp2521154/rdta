import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Accept administrator invitation", robots: { index: false, follow: false } };

const appearance = {
  variables: { colorPrimary: "#0e648c", borderRadius: "10px", fontFamily: "inherit" },
  elements: {
    rootBox: { width: "100%" },
    card: { boxShadow: "none", border: "0", backgroundColor: "transparent", padding: "0" },
    headerTitle: { display: "none" },
    headerSubtitle: { display: "none" },
  },
};

export default function AdminSignUpPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
  return (
    <AuthPage title="Accept administrator invitation" backHref="/admin/login" backLabel="Back to staff sign in">
      {!configured ? (
        <p className="form-message" data-kind="warning" role="status">Clerk is not configured for this local app yet. Add the development Clerk keys to the ignored <code>.env.local</code> file, then restart the website.</p>
      ) : (
        <Suspense fallback={<p className="staff-subtle">Loading secure account setup…</p>}>
          <SignUp
            appearance={appearance}
            forceRedirectUrl="/admin/setup"
            path="/admin/sign-up"
            routing="path"
            signInUrl="/admin/login"
          />
        </Suspense>
      )}
      <p className="staff-subtle">This page accepts a valid invitation sent by an active RDTA administrator. Public account creation is disabled.</p>
    </AuthPage>
  );
}
