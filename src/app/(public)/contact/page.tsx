import { formatPublicPhone } from "@/lib/domain/site-settings";
import Link from "next/link";
import { Breadcrumb, ContentState, PageIntro, PageMain, PageSection } from "@/components/public/public-page";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata = publicMetadata(
  "/contact",
  "Contact",
  "Find verified association contact details and the right route for club enquiries in Ranchi.",
);

const socialLabels = [["website", "Website"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["youtube", "YouTube"]] as const;

export default async function ContactPage() {
  const result = await getPublicSiteProfile();
  const profile = result.status === "available" ? result.profile : null;
  const socials = socialLabels.flatMap(([key, label]) => {
    const href = profile?.socialLinks[key];
    return href ? [{ label, href }] : [];
  });
  const hasContact = Boolean(profile?.phoneNumbers.length || profile?.whatsapp || profile?.email || profile?.publicContact || profile?.address || profile?.directionsUrl || socials.length);
  return (
    <PageMain wide>
      <Breadcrumb current="Contact" />
      <PageIntro eyebrow="Get in touch" title="Contact the right place" description={hasContact ? "Use the approved association contact details below. Club questions are best directed to the listed training location." : "Choose the route that best matches your question. Association contact details will appear after they are confirmed for public use."} />
      <div className="contact-grid">
        <PageSection className="contact-card" number="01" label="Association enquiries" title="Contact the association">
          {result.status === "unavailable" ? <ContentState headingLevel={3} kind="unavailable" title="Contact information could not be loaded"><p>Please reload this page to retry.</p></ContentState> : !hasContact ? <><ContentState headingLevel={3} kind="pending" title="Public contact details are being confirmed"><p>Approved association contact details will appear here when they are available.</p></ContentState><p>For training questions, use the club directory to find the relevant location.</p></> : <div className="approved-contact-list">
            {profile?.phoneNumbers.map((phone, index) => (
              <p className="association-phone" key={phone}>
                <strong>{index === 0 ? "Primary phone" : "Additional phone"}</strong><br />
                <a href={`tel:${phone}`}>Call {formatPublicPhone(phone)}</a>
              </p>
            ))}
            {profile?.whatsapp && <p><strong>WhatsApp</strong><br /><a href={`https://wa.me/${profile.whatsapp.slice(1)}`} rel="noopener noreferrer" target="_blank">Message the association<span className="sr-only"> (opens in a new tab)</span></a></p>}
            {profile?.email && <p><strong>Email</strong><br /><a href={`mailto:${profile.email}`}>{profile.email}</a></p>}
            {profile?.publicContact && <p><strong>Additional contact</strong><br />{profile.publicContact}</p>}
            {profile?.address && <p><strong>Public address</strong><br />{profile.address}</p>}
            {profile?.directionsUrl && <p><strong>Directions</strong><br /><a className="button-secondary" href={profile.directionsUrl} rel="noopener noreferrer" target="_blank">Get directions <span className="sr-only">(opens in a new tab)</span></a></p>}
            {socials.length > 0 && <div><strong>Association links</strong><ul>{socials.map(({ label, href }) => <li key={label}><a aria-label={`${label} association page (opens in a new tab)`} href={href} rel="noopener noreferrer" target="_blank">{label}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul></div>}
          </div>}
        </PageSection>
        <PageSection className="contact-card contact-card--accent" number="02" label="Training enquiries" title="Ask a club about training">
          <p>For questions about a training location, classes or joining, use the club’s own confirmed public contact details.</p>
          <Link className="button-primary" href="/clubs">Browse club information <span aria-hidden="true">→</span></Link>
        </PageSection>
      </div>
      <PageSection className="contact-corrections" label="Corrections and privacy" title="Request a correction or privacy review">
        {profile?.privacyContact ? <p>For corrections or privacy requests, email <a href={`mailto:${profile.privacyContact}`}>{profile.privacyContact}</a>.</p> : <p>A dedicated contact for corrections and privacy requests will be listed here once confirmed.</p>}
        <Link className="text-link" href="/privacy">Read the privacy information <span aria-hidden="true">→</span></Link>
      </PageSection>
    </PageMain>
  );
}
