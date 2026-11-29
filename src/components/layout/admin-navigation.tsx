"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavigationSection } from "@/lib/navigation";

export function AdminNavigation() {
  const pathname = usePathname();
  return <nav aria-label="Staff administration" className="admin-nav">
    <Link aria-current={pathname === "/admin" ? "page" : undefined} data-active={pathname === "/admin"} href="/admin">Dashboard</Link>
    <Link aria-current={isNavigationSection(pathname, "/admin/manage") ? "page" : undefined} data-active={isNavigationSection(pathname, "/admin/manage")} href="/admin/manage">Website content</Link>
    <Link aria-current={isNavigationSection(pathname, "/admin/staff") ? "page" : undefined} data-active={isNavigationSection(pathname, "/admin/staff")} href="/admin/staff">Administrators</Link>
  </nav>;
}
