import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PublicAnalytics } from "@/components/analytics/public-analytics";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";

export const dynamic = "force-dynamic";

const associationName = "Ranchi District Taekwondo Association";

export const metadata: Metadata = {
  title: { default: associationName, template: `%s | ${associationName}` },
};

async function ProfileHeader() {
  const result = await getPublicSiteProfile();
  return <SiteHeader associationName={result.status === "available" ? result.profile?.associationName ?? associationName : associationName} />;
}

async function ProfileDataWarning() {
  const result = await getPublicSiteProfile();
  return result.status === "unavailable"
    ? <p className="form-message public-data-warning" data-kind="error" role="alert">Approved association information could not be loaded. Please reload to retry; contact details and association text may be unavailable.</p>
    : null;
}

async function ProfileFooter() {
  const result = await getPublicSiteProfile();
  return <SiteFooter profile={result.status === "available" ? result.profile : null} />;
}

export default function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="site-shell public-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Suspense fallback={<SiteHeader associationName={associationName} />}>
        <ProfileHeader />
      </Suspense>
      <main className="main-content public-main" id="main-content" tabIndex={-1}>
        <Suspense fallback={null}>
          <ProfileDataWarning />
        </Suspense>
        {children}
      </main>
      <Suspense fallback={<SiteFooter />}>
        <ProfileFooter />
      </Suspense>
      <PublicAnalytics />
    </div>
  );
}
