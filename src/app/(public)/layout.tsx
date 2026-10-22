import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const result = await getPublicSiteProfile();
  const associationName = result.status === "available" ? result.profile?.associationName : null;
  const title = associationName || "Ranchi District Taekwondo Association";
  return { title: { default: title, template: `%s | ${title}` } };
}

export default async function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  const result = await getPublicSiteProfile();
  const profile = result.status === "available" ? result.profile : null;
  return (
    <div className="site-shell public-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader associationName={profile?.associationName ?? undefined} />
      <main className="main-content public-main" id="main-content" tabIndex={-1}>
        {result.status === "unavailable" && <p className="form-message public-data-warning" data-kind="error" role="alert">Approved association information could not be loaded. Please reload to retry; contact details and association text may be unavailable.</p>}
        {children}
      </main>
      <SiteFooter profile={profile} />
    </div>
  );
}
