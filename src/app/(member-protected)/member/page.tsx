import { redirect } from "next/navigation";
import Link from "next/link";
import { AssociationLogo } from "@/components/ui/association-logo";
import { ThemeSelector } from "@/components/theme/theme-selector";
import { BackLink } from "@/components/ui/back-link";
import { canAccessResource } from "@/lib/auth/access-policy";
import { getMemberIdentity } from "@/lib/auth/member-identity";
import { signOutMemberAction } from "@/lib/auth/member-actions";

export const metadata = { title: "Visitor area", robots: { index: false, follow: false } };

export default async function MemberHomePage() {
  const identity = await getMemberIdentity();
  if (!identity) redirect("/member/sign-in?notice=session&returnTo=%2Fmember");
  if (!canAccessResource({ level: "registered" }, identity)) redirect("/member/sign-in?notice=access");

  return (
    <>
      <a className="skip-link" href="#member-content">Skip to main content</a>
      <header className="site-header">
        <div className="member-header-inner">
          <Link aria-label="Ranchi District Taekwondo Association home" className="brand admin-brand" href="/">
            <AssociationLogo />
            <span className="brand-name">Ranchi District Taekwondo Association</span>
          </Link>
          <div className="member-header__actions"><ThemeSelector /><form action={signOutMemberAction}><button className="button-secondary" type="submit">Sign out</button></form></div>
        </div>
      </header>
      <main className="member-main" id="member-content" tabIndex={-1}>
        <BackLink className="member-back-link" href="/">Back to website</BackLink>
        <section aria-labelledby="member-title" className="panel member-panel">
          <p className="eyebrow">Registered visitor area</p>
          <h1 id="member-title">Welcome</h1>
          <p>You are signed in. RDTA has not published any registered-only information here yet.</p>
          <p>Public club, event, and notice information remains available without signing in. Registration does not provide access to athlete or guardian records.</p>
          <div className="member-panel__links"><Link className="button-primary" href="/clubs">Find a club</Link><Link className="button-secondary" href="/events">Explore events</Link></div>
        </section>
      </main>
      <footer className="site-footer"><div className="admin-footer-inner"><Link href="/">Ranchi District Taekwondo Association</Link></div></footer>
    </>
  );
}
