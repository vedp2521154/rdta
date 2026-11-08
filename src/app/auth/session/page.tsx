import type { Metadata } from "next";
import { AuthFragmentHandler } from "@/components/auth/auth-fragment-handler";

export const metadata: Metadata = {
  title: "Completing staff sign in",
  robots: { index: false, follow: false },
};

export default function AuthSessionPage() {
  return <AuthFragmentHandler />;
}
