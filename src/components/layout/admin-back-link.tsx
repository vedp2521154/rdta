"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminBackLink() {
  const pathname = usePathname();
  if (pathname === "/admin") return null;

  return (
    <Link className="back-link admin-back-link" href="/admin">
      <span aria-hidden="true">←</span>
      <span>Back to dashboard</span>
    </Link>
  );
}
