import Link from "next/link";
import { ThemeSelector } from "@/components/theme/theme-selector";
import { signOutAction } from "@/lib/auth/actions";
import type { StaffAccess } from "@/lib/auth/staff-context";
import { AssociationLogo } from "@/components/ui/association-logo";
import { AdminNavigation } from "@/components/layout/admin-navigation";

export function AdminHeader({ staff }: { staff: StaffAccess }) {
  return (
    <header className="site-header">
      <div className="admin-header-inner">
        <div className="admin-header__identity">
          <Link aria-label="Ranchi District Taekwondo Association staff dashboard" className="brand admin-brand" href="/admin">
            <AssociationLogo />
            <span className="brand-name">Ranchi District Taekwondo Association</span>
          </Link>
          <div className="staff-subtle">Staff dashboard · {staff.display_name}</div>
        </div>
        <AdminNavigation isAdmin={staff.role === "admin"} />
        <div className="action-row">
          <ThemeSelector />
          <form action={signOutAction}><button className="button-secondary" type="submit">Sign out</button></form>
        </div>
      </div>
    </header>
  );
}
