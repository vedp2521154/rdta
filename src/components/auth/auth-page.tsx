import Link from "next/link";
import type { ReactNode } from "react";
import { BackLink } from "@/components/ui/back-link";
import { AssociationLogo } from "@/components/ui/association-logo";

export function AuthPage({
  children,
  title,
  backHref = "/",
  backLabel = "Back to website",
  description,
  variant = "default",
}: {
  children: ReactNode;
  title: string;
  backHref?: string;
  backLabel?: string;
  description?: string;
  variant?: "default" | "sign-in";
}) {
  const isSignIn = variant === "sign-in";

  if (isSignIn) {
    return (
      <div className="admin-shell auth-shell auth-shell--sign-in">
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <main className="auth-login-layout" id="main-content">
          <aside aria-label="Ranchi District Taekwondo Association" className="auth-login-aside">
            <Link aria-label="Ranchi District Taekwondo Association home" className="auth-login-brand" href="/">
              <AssociationLogo className="association-logo--auth" alt="" />
              <span><strong>RDTA</strong><small>Ranchi District Taekwondo Association</small></span>
            </Link>
            <div className="auth-login-aside-copy">
              <p className="auth-login-kicker"><span aria-hidden="true" /> Official staff portal</p>
              <h1>One portal.<br />For RDTA.</h1>
              <p>Manage the association website, club information and public updates from one secure place.</p>
            </div>
            <div className="auth-login-aside-footer">
              <span>Ranchi, Jharkhand</span>
              <span>Authorised staff only</span>
            </div>
            <span aria-hidden="true" className="auth-login-watermark">RDTA</span>
          </aside>
          <section aria-labelledby="auth-title" className="auth-login-content">
            <BackLink className="auth-back-link" href={backHref}>{backLabel}</BackLink>
            <div className="auth-login-form-wrap">
              <p className="auth-login-section-label">Staff access</p>
              <h1 id="auth-title">{title}</h1>
              {description && <p className="auth-login-intro">{description}</p>}
              <div className="form-stack">{children}</div>
            </div>
            <p className="auth-login-legal">Ranchi District Taekwondo Association <span aria-hidden="true">·</span> Secure administrator access</p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="admin-shell auth-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <div className="admin-header-inner">
          <Link aria-label="Ranchi District Taekwondo Association home" className="brand admin-brand" href="/">
            <AssociationLogo className="association-logo--admin" alt="" />
            <span className="brand-name">Ranchi District Taekwondo Association</span>
          </Link>
        </div>
      </header>
      <main className="admin-main" id="main-content">
        <BackLink className="auth-back-link" href={backHref}>{backLabel}</BackLink>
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
