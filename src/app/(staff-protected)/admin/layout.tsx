import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminHeader } from "@/components/layout/admin-header";
import { AdminBackLink } from "@/components/layout/admin-back-link";
import { requireStaffCapability } from "@/lib/auth/staff-context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ProtectedAdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { staff } = await requireStaffCapability("dashboard:access");
  return (
    <div className="admin-shell">
      <a className="skip-link" href="#admin-main">Skip to main content</a>
      <AdminHeader staff={staff} />
      <main className="admin-main" id="admin-main">
        <AdminBackLink />
        {children}
      </main>
      <footer className="site-footer"><div className="admin-footer-inner">Ranchi District Taekwondo Association · Staff area</div></footer>
    </div>
  );
}
