import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AdminHeader } from "@/components/layout/admin-header";
import { AdminNavigation } from "@/components/layout/admin-navigation";
import { AdminLoadingPanel } from "@/components/layout/admin-loading";
import { requireStaffCapability } from "@/lib/auth/staff-context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ProtectedAdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense fallback={<AdminShellLoading />}>
      <AuthorizedAdminShell>{children}</AuthorizedAdminShell>
    </Suspense>
  );
}

async function AuthorizedAdminShell({ children }: Readonly<{ children: ReactNode }>) {
  const { staff } = await requireStaffCapability("dashboard:access");
  return (
    <div className="admin-shell">
      <a className="skip-link" href="#admin-main">Skip to main content</a>
      <AdminHeader staff={staff} />
      <div className="admin-workspace">
        <AdminNavigation role={staff.role} />
        <main className="admin-main" id="admin-main">{children}</main>
      </div>
      <footer className="site-footer"><div className="admin-footer-inner">Ranchi District Taekwondo Association · Staff area</div></footer>
    </div>
  );
}

function AdminShellLoading() {
  return (
    <div className="admin-shell">
      <a className="skip-link" href="#admin-main">Skip to main content</a>
      <header className="site-header">
        <div className="admin-header-inner">
          <div className="admin-header__identity">
            <span className="brand admin-brand"><span className="brand-name">Ranchi District Taekwondo Association</span></span>
            <div className="staff-subtle">Staff dashboard</div>
          </div>
        </div>
      </header>
      <main className="admin-main" id="admin-main">
        <AdminLoadingPanel message="Verifying administrator access…" />
      </main>
      <footer className="site-footer"><div className="admin-footer-inner">Ranchi District Taekwondo Association · Staff area</div></footer>
    </div>
  );
}
