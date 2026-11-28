import type { Metadata } from "next";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { NotFoundContent } from "@/components/public/not-found-content";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { getPublicLogoSource } from "@/lib/data/public/media";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you are looking for is not available.",
  robots: { index: false, follow: true },
};

export default async function NotFound() {
  const result = await getPublicSiteProfile();
  const profile = result.status === "available" ? result.profile : null;
  const logoSrc = await getPublicLogoSource(profile?.logoAssetId);
  return (
    <div className="site-shell public-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader associationName={profile?.associationName ?? undefined} logoSrc={logoSrc} />
      <main className="main-content public-main" id="main-content" tabIndex={-1}>
        <NotFoundContent />
      </main>
      <SiteFooter profile={profile} logoSrc={logoSrc} />
    </div>
  );
}
