import { Breadcrumb, ContentState, PageIntro, PageMain, PageSection } from "@/components/public/public-page";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata = publicMetadata(
  "/privacy",
  "Privacy",
  "How the RDTA website handles browser preferences, sign-in, and privacy or correction requests.",
);

function CopyBlock({ children }: { children: string }) {
  return <div className="plain-copy">{children.split(/(?:\r?\n){2,}/).map((part, index) => <p key={index}>{part.trim()}</p>)}</div>;
}

export default async function PrivacyPage() {
  const result = await getPublicSiteProfile();
  const approvedText = result.status === "available" ? result.profile?.privacyText : null;
  const privacyCopyNeedsReview = Boolean(approvedText && /\b(?:supabase|convex auth|passkey|aal2|totp|rdta-theme|appearance setting|visitor sign.?in|member area)\b/i.test(approvedText));
  const currentApprovedText = privacyCopyNeedsReview ? null : approvedText;

  return (
    <PageMain>
      <Breadcrumb current="Privacy" />
      <PageIntro eyebrow="Privacy and public information" title="Privacy" description="How this site handles information and how to contact RDTA about privacy or corrections." />
      {currentApprovedText ? <p>This public information has been approved for publication.</p> : <ContentState kind="pending" title={privacyCopyNeedsReview ? "Published privacy text needs review" : "Preliminary summary · pending association review"}><p>{privacyCopyNeedsReview ? "The currently published privacy wording no longer matches the site's active features. It is withheld until RDTA reviews and republishes the wording." : "This summary describes current site behavior. It is not a final association privacy policy and must be reviewed before production launch."}</p></ContentState>}
      {result.status === "unavailable" ? (
        <ContentState kind="unavailable" title="The approved privacy text couldn't be checked"><p>The factual summary below describes the current site behavior. Please try again later to check for approved association wording.</p></ContentState>
      ) : null}
      {currentApprovedText ? <PageSection className="privacy-approved" label="Approved text" title="Association privacy information"><CopyBlock>{currentApprovedText}</CopyBlock></PageSection> : null}
      <PageSection className="privacy-section" number="01" label="Current site practices" title="Information and site operation">
        <div className="privacy-columns">
          <section><h3>Display</h3><p>The site uses one consistent light appearance across public and staff pages. It does not store a display preference in a browser cookie.</p></section>
          <section><h3>Staff access</h3><p>Staff access is controlled by association administrators. Clerk processes staff sign-in and session information; Convex verifies signed Clerk tokens and stores the RDTA staff role and active-access status. Creating an account does not grant dashboard access.</p></section>
          <section><h3>Public information</h3><p>Club, event, notice, achievement and Gallery information is available without creating an account or signing in.</p></section>
          <section><h3>Forms and analytics</h3><p>This site does not offer a stored enquiry form. It is prepared for privacy-focused Vercel Web Analytics on opted-in Vercel production deployments only; analytics collection is not confirmed active for the current site deployment. If enabled, it counts public page views and estimated visitors, filters recognized automated traffic, and removes query strings and fragments before page-view events are sent. Staff authentication, recovery and callback routes are outside the public layout and are not instrumented. The administrator dashboard also shows an approximate live count of public-page sessions. The counter uses a random in-memory tab identifier sent to Convex, is not linked to a staff or visitor account, and removes sessions when a tab closes where possible; sessions without a heartbeat stop counting after 30 seconds and are cleaned up during later visitor activity. The dashboard&apos;s page-view report stores aggregate daily counts for public routes and content sections; repeat page loads count again, so these figures are page views rather than unique people. Detail pages are grouped by section. This report does not store IP addresses, browser identifiers, query text or fragments, and its aggregate daily totals do not currently have a scheduled deletion period. The application does not send names, email addresses, phone numbers, authentication tokens, or private page content to analytics. Vercel describes visitor figures as anonymized, cookie-free estimates using a daily rotating hash, so people are not tracked between days.</p></section>
          <section><h3>Hosting, content and media</h3><p>Convex stores the website&apos;s application data and approved public media. Uploaded original photos remain private while they are reviewed; only approved public derivatives are served publicly. The site host and Convex may process technical, session and security information needed to operate the service. External destinations may have their own privacy practices. Copies saved or shared outside this site may not be removable by the association.</p></section>
        </div>
      </PageSection>
      <PageSection className="privacy-section" number="02" label="Privacy contact and open details" title="Requests, corrections and review">
        {result.status === "available" && result.profile?.privacyContact ? <p>For privacy and correction requests, contact <a href={`mailto:${result.profile.privacyContact}`}>{result.profile.privacyContact}</a>.</p> : <p>A public privacy and correction contact has not yet been confirmed, so no contact destination is listed here.</p>}
        {result.status === "available" && result.profile?.privacyVersion ? <p>Published privacy text version: {result.profile.privacyVersion}.</p> : null}
        <p>Details such as legal obligations, response timelines and retention periods are not stated here because they have not been confirmed.</p>
      </PageSection>
    </PageMain>
  );
}
