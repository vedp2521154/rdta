"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavigationSection } from "@/lib/navigation";

export function AdminNavigation({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const links = [
    { href: "/admin/content", label: "Revisions" },
    { href: "/admin/clubs", label: "Clubs" },
    { href: "/admin/events", label: "Events" },
    { href: "/admin/notices", label: "Notices" },
    { href: "/admin/achievements", label: "Achievements" },
    { href: "/admin/media", label: "Gallery" },
    ...(isAdmin ? [
      { href: "/admin/localities", label: "Localities" },
      { href: "/admin/settings", label: "Site settings" },
      { href: "/admin/staff", label: "Staff" },
    ] : []),
  ];
  return <nav aria-label="Staff administration" className="admin-nav">
    <Link aria-current={pathname === "/admin" ? "page" : undefined} data-active={pathname === "/admin"} href="/admin">Dashboard</Link>
    {links.map(({ href, label }) => <Link aria-current={pathname === href ? "page" : undefined} data-active={isNavigationSection(pathname, href)} href={href} key={href}>{label}</Link>)}
  </nav>;
}
