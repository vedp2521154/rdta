import Link from "next/link";
import type { StaffAccess } from "@/lib/auth/staff-context";
import { ClerkSignOut } from "@/components/auth/clerk-sign-out";

export function AdminHeader({ staff }: { staff: StaffAccess }) {
  return (
    <header className="site-header">
      <div className="admin-header-inner admin-header-inner--console">
        <div className="admin-header__identity">
          <Link aria-label="Ranchi District Taekwondo Association staff dashboard" className="brand admin-brand" href="/admin">
            <span aria-hidden="true" className="admin-brand-mark">R</span>
            <span className="brand-name">Ranchi District Taekwondo Association</span>
          </Link>
          <span className="admin-header__product-label">Association management</span>
        </div>
        <div className="admin-header__account">
          <div className="admin-header__account-copy"><strong>{staff.display_name}</strong><span>{staff.role === "admin" ? "Administrator" : "Editor"}</span></div>
          <ClerkSignOut />
        </div>
      </div>
    </header>
  );
}
