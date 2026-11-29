import Link from "next/link";
import type { StaffAccess } from "@/lib/auth/staff-context";
import { AdminNavigation } from "@/components/layout/admin-navigation";
import { ClerkSignOut } from "@/components/auth/clerk-sign-out";

export function AdminHeader({ staff }: { staff: StaffAccess }) {
  return (
    <header className="site-header">
      <div className="admin-header-inner">
        <div className="admin-header__identity">
          <Link aria-label="Ranchi District Taekwondo Association staff dashboard" className="brand admin-brand" href="/admin">
            <span className="brand-name">Ranchi District Taekwondo Association</span>
          </Link>
          <div className="staff-subtle">Staff dashboard · {staff.display_name}</div>
        </div>
        <AdminNavigation />
        <div className="action-row">
          <ClerkSignOut />
        </div>
      </div>
    </header>
  );
}
