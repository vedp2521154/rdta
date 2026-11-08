import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeSelector } from "@/components/theme/theme-selector";
import { AssociationLogo } from "@/components/ui/association-logo";
import { BackLink } from "@/components/ui/back-link";

export function MemberAuthPage({
  children,
  title,
  backHref = "/",
  backLabel = "Back to website",
}: {
  children: ReactNode;
  title: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="admin-shell auth-shell member-auth-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <div className="admin-header-inner">
          <Link aria-label="Ranchi District Taekwondo Association home" className="brand admin-brand" href="/">
            <AssociationLogo />
            <span className="brand-name">Ranchi District Taekwondo Association</span>
          </Link>
          <ThemeSelector />
        </div>
      </header>
      <main className="admin-main" id="main-content">
        <BackLink className="auth-back-link" href={backHref}>{backLabel}</BackLink>
        <section aria-labelledby="member-auth-title" className="panel">
          <p className="eyebrow">Registered visitor access</p>
          <h1 id="member-auth-title">{title}</h1>
          <div className="form-stack">{children}</div>
        </section>
      </main>
      <footer className="site-footer"><div className="admin-footer-inner"><Link href="/">Ranchi District Taekwondo Association</Link></div></footer>
    </div>
  );
}
