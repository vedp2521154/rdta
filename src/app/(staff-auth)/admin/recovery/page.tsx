import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Passkey account access", robots: { index: false, follow: false } };

export default function AdminRecoveryPage() {
  return <AuthPage backHref="/admin/login" backLabel="Back to staff sign in" title="Passkey account access">
    <p className="staff-subtle">Convex sign-in does not use passwords or recovery emails. If you still have another device with your passkey, sign in there and register a replacement passkey. If you lost all passkeys, contact a backup administrator through a separately verified channel. They must verify your identity before approving another account; otherwise, ask the site maintainer to restore access through a reviewed Convex process.</p>
  </AuthPage>;
}
