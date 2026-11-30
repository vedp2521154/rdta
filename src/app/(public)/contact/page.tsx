import { formatPublicPhone } from "@/lib/domain/site-settings";
import Link from "next/link";
import { Breadcrumb, ContentState, PageIntro, PageMain, PageSection } from "@/components/public/public-page";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";
import { ContactIcon } from "@/components/ui/contact-icon";

export const metadata = publicMetadata(
  "/contact",
  "Contact",
  "Find verified association contact details and the right route for club enquiries in Ranchi.",
);

const socialLabels = [["website", "Website"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["youtube", "YouTube"]] as const;

export default async function ContactPage() {
  const result = await getPublicSiteProfile();
  const profile = result.profile;
  const socials = socialLabels.flatMap(([key, label]) => {
    const href = profile?.socialLinks[key];
    return href ? [{ icon: key, label, href }] : [];
  });
  const hasContact = Boolean(profile?.phoneNumbers.length || profile?.whatsapp || profile?.email || profile?.publicContact || profile?.address || profile?.directionsUrl || socials.length);
  return (
    <PageMain wide>
      <Breadcrumb current="Contact" />
      <PageIntro eyebrow="Get in touch" title="Contact the right place" description={hasContact ? "Use the approved association contact details below. Club questions are best directed to the listed training location." : "Choose the route that best matches your question. Association contact details will appear after they are confirmed for public use."} />
      <div className="contact-grid">
        <PageSection className="contact-card" number="01" label="Association enquiries" title="Contact the association">
          {result.status === "unavailable" ? <p className="form-message" data-kind="warning" role="status">Other association information is temporarily unavailable. Confirmed public contact details are shown below.</p> : null}
          {!hasContact ? <><ContentState headingLevel={3} kind="pending" title="Public contact details are being confirmed"><p>Approved association contact details will appear here when they are available.</p></ContentState><p>For training questions, use the club directory to find the relevant location.</p></> : <div className="approved-contact-list">
            {profile?.phoneNumbers.map((phone, index) => (
              <a className="contact-method" href={`tel:${phone}`} key={phone}>
                <ContactIcon name="phone" />
                <span className="contact-method__copy"><span>{index === 0 ? "Primary phone" : "Additional phone"}</span><strong>{formatPublicPhone(phone)}</strong></span>
                <span aria-hidden="true" className="contact-method__arrow">↗</span>
              </a>
            ))}
            {profile?.whatsapp && <a className="contact-method" href={`https://wa.me/${profile.whatsapp.slice(1)}`} rel="noopener noreferrer" target="_blank"><ContactIcon name="whatsapp" /><span className="contact-method__copy"><span>WhatsApp</span><strong>Message the association</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span><span className="sr-only"> (opens in a new tab)</span></a>}
            {profile?.email && <a className="contact-method" href={`mailto:${profile.email}`}><ContactIcon name="email" /><span className="contact-method__copy"><span>Email</span><strong>{profile.email}</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span></a>}
            {profile?.publicContact && <div className="contact-method contact-method--static"><ContactIcon name="phone" /><span className="contact-method__copy"><span>Additional contact</span><strong>{profile.publicContact}</strong></span></div>}
            {profile?.address && <div className="contact-method contact-method--static"><ContactIcon name="location" /><span className="contact-method__copy"><span>Public address</span><strong>{profile.address}</strong></span></div>}
            {profile?.directionsUrl && <a className="contact-method" href={profile.directionsUrl} rel="noopener noreferrer" target="_blank"><ContactIcon name="directions" /><span className="contact-method__copy"><span>Visit us</span><strong>Get directions</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span><span className="sr-only"> (opens in a new tab)</span></a>}
            {socials.length > 0 && <div className="contact-social-group"><strong className="contact-social-group__title">Follow the association</strong><div className="contact-social-list">{socials.map(({ icon, label, href }) => <a aria-label={`${label} association page (opens in a new tab)`} className={`contact-social contact-social--${icon}`} href={href} key={label} rel="noopener noreferrer" target="_blank"><ContactIcon name={icon} /><span>{label}</span><span aria-hidden="true" className="contact-method__arrow">↗</span></a>)}</div></div>}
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
