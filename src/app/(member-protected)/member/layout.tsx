import type { ReactNode } from "react";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default function MemberLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="site-shell member-shell">{children}</div>;
}
