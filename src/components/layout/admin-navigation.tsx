"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { roleCan, type StaffCapability, type StaffRole } from "@/lib/auth/capabilities";

type AdminNavItem = {
  label: string;
  href: string;
  capability: StaffCapability;
  icon: string[];
  nested?: boolean;
  matchPaths?: string[];
  excludePaths?: string[];
};

const navigationGroups: { label: string; items: AdminNavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", capability: "dashboard:access", icon: ["M3 3h8v8H3z", "M13 3h8v5h-8z", "M13 10h8v11h-8z", "M3 13h8v8H3z"] },
    ],
  },
  {
    label: "Website content",
    items: [
      { label: "Content manager", href: "/admin/manage", capability: "content:draft", icon: ["M5 4h14", "M5 8h14", "M5 12h9", "M5 16h9", "M5 20h14"] },
      { label: "Clubs", href: "/admin/clubs", capability: "content:draft", icon: ["M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8", "M20 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"], matchPaths: ["/admin/content/clubs"] },
      { label: "Club updates", href: "/admin/content", capability: "content:draft", icon: ["M3 12a9 9 0 1 0 2.64-6.36L3 8", "M3 3v5h5", "M12 7v5l3 2"], nested: true, excludePaths: ["/admin/content/clubs"] },
      { label: "Events", href: "/admin/events", capability: "content:draft", icon: ["M8 2v4", "M16 2v4", "M3 10h18", "M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2z"], nested: true },
      { label: "Notices", href: "/admin/notices", capability: "content:draft", icon: ["M6 3h9l4 4v14H6z", "M15 3v5h5", "M9 12h7", "M9 16h7"], nested: true },
      { label: "Achievements", href: "/admin/achievements", capability: "content:draft", icon: ["m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"], nested: true },
      { label: "Gallery", href: "/admin/media", capability: "content:draft", icon: ["M4 5h16v14H4z", "m5 16 4-4 3 3 3-5 5 6", "M9 9h.01"], nested: true, excludePaths: ["/admin/media/review"] },
      { label: "Photo review", href: "/admin/media/review", capability: "content:publish", icon: ["M4 5h16v14H4z", "m8 12 2.5 2.5L16 9"], nested: true },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Website settings", href: "/admin/settings", capability: "settings:manage", icon: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8", "M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.08-.02a1.7 1.7 0 0 0-1.73.98l-.03.08h-3.4l-.03-.08a1.7 1.7 0 0 0-1.73-.98l-.08.02-1.7-2.94.06-.06A1.7 1.7 0 0 0 9.7 15l-.08-.03v-3.4l.08-.03a1.7 1.7 0 0 0 .98-1.73l-.02-.08 2.94-1.7.06.06a1.7 1.7 0 0 0 1.88.34l.03-.08h3.4l.03.08a1.7 1.7 0 0 0 .98 1.73l.08.03v3.4z"] },
      { label: "Locations", href: "/admin/localities", capability: "settings:manage", icon: ["M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0", "M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4"] },
      { label: "Administrators", href: "/admin/staff", capability: "staff:manage", icon: ["M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8", "M20 8v6", "M17 11h6"] },
    ],
  },
];

function isItemActive(pathname: string, item: AdminNavItem) {
  if (item.excludePaths?.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return false;
  return pathname === item.href
    || (item.nested === true && pathname.startsWith(`${item.href}/`))
    || item.matchPaths?.some((path) => pathname === path || pathname.startsWith(`${path}/`)) === true;
}

export function AdminNavigation({ role }: { role: StaffRole }) {
  const pathname = usePathname();
  return <aside aria-label="Admin workspace navigation" className="admin-sidebar">
    <p className="admin-sidebar__caption">WORKSPACE</p>
    {navigationGroups.map((group) => {
      const items = group.items.filter((item) => roleCan(role, item.capability));
      if (items.length === 0) return null;
      return <section aria-label={group.label} className="admin-nav-group" key={group.label}>
        <h2>{group.label}</h2>
        <nav aria-label={group.label} className="admin-nav">
          {items.map((item) => {
            const active = isItemActive(pathname, item);
            return <Link aria-current={active ? "page" : undefined} className="admin-nav__link" data-active={active} href={item.href} key={item.href}>
              <svg aria-hidden="true" className="admin-nav__icon" fill="none" viewBox="0 0 24 24"><path d={item.icon.join(" ")} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></svg>
              <span>{item.label}</span>
              {active && <span aria-hidden="true" className="admin-nav__current">Current</span>}
            </Link>;
          })}
        </nav>
      </section>;
    })}
  </aside>;
}
