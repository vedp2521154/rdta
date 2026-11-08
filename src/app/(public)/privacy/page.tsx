import { Breadcrumb, ContentState, PageIntro, PageMain, PageSection } from "@/components/public/public-page";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata = publicMetadata(
  "/privacy",
  "Privacy",
  "A preliminary summary of the site's current privacy practices, pending association review.",
);

function CopyBlock({ children }: { children: string }) {
  return <div className="plain-copy">{children.split(/\n{2,}/).map((part, index) => <p key={index}>{part.trim()}</p>)}</div>;
}

export default async function PrivacyPage() {
  const result = await getPublicSiteProfile();
  const approvedText = result.status === "available" ? result.profile?.privacyText : null;

  return (
    <PageMain>
      <Breadcrumb current="Privacy" />
      <PageIntro eyebrow="Privacy and public information" title="Privacy" description="How this site currently handles information, and what still needs association review." />
      <ContentState kind="pending" title={approvedText ? "Association-approved privacy information" : "Preliminary summary · pending association review"}>
        <p>{approvedText ? "This public information has been approved for publication." : "This summary describes the current site foundation. It is not a final association privacy policy and must be reviewed before production launch."}</p>
      </ContentState>
      {result.status === "unavailable" ? (
        <ContentState kind="unavailable" title="The approved privacy text couldn't be checked"><p>The factual summary below describes the current site behavior. Please try again later to check for approved association wording.</p></ContentState>
      ) : null}
      {approvedText ? <PageSection className="privacy-approved" label="Approved text" title="Association privacy information"><CopyBlock>{approvedText}</CopyBlock></PageSection> : null}
      <PageSection className="privacy-section" number="01" label="Current site practices" title="Information and site operation">
        <div className="privacy-columns">
          <section><h3>Theme preference</h3><p>If you choose Light or Dark, this site saves that preference in a same-site browser cookie for up to one year. System mode follows your device’s appearance setting. The cookie does not identify you.</p></section>
          <section><h3>Staff access</h3><p>Staff access is invitation-only and uses an authentication provider. The provider and site host may process account, session and operational security information when those services are enabled.</p></section>
          <section><h3>Visitor sign-in</h3><p>Visitors can request email sign-in instructions. If sign-in is enabled, Supabase Auth processes the submitted email address and session information. Email delivery, account creation settings, retention and contact ownership still need confirmation before visitor access is ready for production. Visitor sign-in does not grant access to staff or athlete records.</p></section>
          <section><h3>Forms and analytics</h3><p>This site does not offer a stored enquiry form. It is prepared for privacy-focused Vercel Web Analytics on opted-in Vercel production deployments only; analytics collection is not confirmed active for the current site deployment. If enabled, it counts public page views and estimated visitors, filters recognized automated traffic, and removes query strings and fragments before page-view events are sent. Staff, visitor-account, sign-in, recovery, and callback routes are outside the public layout and are not instrumented. The application does not send names, email addresses, phone numbers, authentication tokens, or private page content to analytics. Vercel describes visitor figures as anonymized, cookie-free estimates using a daily rotating hash, so people are not tracked between days.</p></section>
          <section><h3>External links and media</h3><p>External destinations may have their own privacy practices. Public photos or association details should appear here only after review and approval. Copies saved or shared outside this site may not be removable by the association.</p></section>
        </div>
      </PageSection>
      <PageSection className="privacy-section" number="02" label="Before launch" title="Requests, corrections and review">
        {result.status === "available" && result.profile?.privacyContact ? <p>For privacy and correction requests, contact <a href={`mailto:${result.profile.privacyContact}`}>{result.profile.privacyContact}</a>.</p> : <p>A public privacy and correction contact has not yet been confirmed, so no contact destination is listed here. The association needs to approve its privacy wording, identify a reachable contact, and confirm relevant hosting/logging and retention practices before launch.</p>}
        {result.status === "available" && result.profile?.privacyVersion ? <p>Published privacy text version: {result.profile.privacyVersion}.</p> : null}
        <p>Details such as legal obligations, response timelines and retention periods are not stated here because they have not been confirmed.</p>
      </PageSection>
    </PageMain>
  );
}
