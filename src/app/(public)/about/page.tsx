import Link from "next/link";
import { Breadcrumb, ContentState, PageIntro, PageMain, PageSection } from "@/components/public/public-page";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata = publicMetadata(
  "/about",
  "About",
  "Learn about the Ranchi District Taekwondo Association and its public information in Ranchi, Jharkhand.",
);

function ApprovedText({ title, value }: { title: string; value: string }) {
  return <section className="approved-copy"><h3>{title}</h3>{value.split(/(?:\r?\n){2,}/).map((part, index) => <p key={`${title}-${index}`}>{part.trim()}</p>)}</section>;
}

export default async function AboutPage() {
  const result = await getPublicSiteProfile();
  const profile = result.status === "available" ? result.profile : null;
  const hasApprovedProfile = Boolean(profile?.about || profile?.mission || profile?.history || profile?.affiliationWording);

  return (
    <PageMain>
      <Breadcrumb current="About" />
      <PageIntro eyebrow="Ranchi, Jharkhand" title="About the association" description="The public profile for Ranchi District Taekwondo Association." />
      {result.status === "unavailable" ? (
        <ContentState kind="unavailable" title="The association profile is temporarily unavailable"><p>Please check back soon. You can still browse club information or see the available contact options.</p></ContentState>
      ) : null}
      {result.status === "available" && !hasApprovedProfile ? (
        <ContentState kind="pending" title="The public overview is being prepared"><p>The association overview, mission, geographic scope and any history or affiliation details will appear here once they have been confirmed for publication.</p></ContentState>
      ) : null}
      {profile?.mission || profile?.about ? (
        <div className="about-overview-grid">
          {profile.mission ? <PageSection className="about-mission" label="Purpose" title="Our mission"><ApprovedText title="Mission" value={profile.mission} /></PageSection> : null}
          {profile.about ? <PageSection className="about-overview" label="Overview" title="About RDTA"><ApprovedText title="Association overview" value={profile.about} /></PageSection> : null}
        </div>
      ) : null}
      {profile?.history || profile?.affiliationWording ? (
        <PageSection className="about-details" label="Confirmed details" title="More about the association">
          {profile.history ? <ApprovedText title="History" value={profile.history} /> : null}
          {profile.affiliationWording ? <ApprovedText title="Affiliations" value={profile.affiliationWording} /> : null}
        </PageSection>
      ) : null}
      <section className="next-step-panel">
        <div><p className="eyebrow">Explore locally</p><h2>Looking for training information?</h2><p>Start with the public club directory or get in touch with the association.</p></div>
        <div className="action-row"><Link className="button-primary" href="/clubs">Find a club <span aria-hidden="true">→</span></Link><Link className="text-link" href="/contact">Contact <span aria-hidden="true">→</span></Link></div>
      </section>
    </PageMain>
  );
}
