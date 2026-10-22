import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth/auth-page";
import { RecoveryRequestForm, SetPasswordForm } from "@/components/auth/recovery-forms";
import { getVerifiedIdentity } from "@/lib/auth/staff-context";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Password recovery", robots: { index: false, follow: false } };

export default async function AdminRecoveryPage() {
  const [identity, configured] = await Promise.all([getVerifiedIdentity(), Promise.resolve(isSupabaseConfigured())]);
  return (
    <AuthPage title={identity ? "Set or update your password" : "Recover account access"}>
      {!configured && <p className="form-message" data-kind="warning" role="status">Password recovery is not configured. Add local Supabase values and approved redirect URLs before using staff recovery.</p>}
      {!configured && <Link className="text-link" href="/admin/login">Back to staff sign in</Link>}
      {identity && <p className="staff-subtle">This signed-in account can set a new password. After saving, complete authenticator verification before opening the dashboard.</p>}
      {configured && (identity ? <SetPasswordForm /> : <RecoveryRequestForm />)}
    </AuthPage>
  );
}
