import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeSelector } from "@/components/theme/theme-selector";
import { AssociationLogo } from "@/components/ui/association-logo";

export function AuthPage({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="admin-shell auth-shell">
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
        <section aria-labelledby="auth-title" className="panel">
          <p className="eyebrow">Staff access</p>
          <h1 id="auth-title">{title}</h1>
          <div className="form-stack">{children}</div>
        </section>
      </main>
      <footer className="site-footer"><div className="admin-footer-inner">Ranchi District Taekwondo Association</div></footer>
    </div>
  );
}
