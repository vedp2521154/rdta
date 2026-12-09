import Link from "next/link";
import { Breadcrumb, ContentState, PageMain, PageSection } from "@/components/public/public-page";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";
import { ContactIcon } from "@/components/ui/contact-icon";
import { PhoneNumberLinks } from "@/components/public/phone-number-links";

export const metadata = publicMetadata(
  "/contact",
  "Contact RDTA",
  "Find official Ranchi District Taekwondo Association contact details, directions and training-club enquiry links.",
);

const socialLabels = [["website", "Website"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["youtube", "YouTube"]] as const;

export default async function ContactPage() {
  const result = await getPublicSiteProfile();
  const profile = result.profile;
  const socials = socialLabels.flatMap(([key, label]) => {
    const href = profile?.socialLinks[key];
    return href ? [{ icon: key, label, href }] : [];
  });
  const hasCommunication = Boolean(profile?.phoneNumbers.length || profile?.whatsapp || profile?.email || profile?.publicContact || socials.length);
  return (
    <PageMain wide>
      <Breadcrumb current="Contact" />
      <header aria-labelledby="contact-title" className="contact-hero">
        <div className="contact-hero__copy">
          <p className="contact-hero__eyebrow">Official contact <span aria-hidden="true">/</span> Ranchi, Jharkhand</p>
          <h1 id="contact-title">Find the right way to reach RDTA.</h1>
          <p className="contact-hero__description">For association enquiries, use the confirmed contact options below. For classes and branch details, go straight to the club directory.</p>
          <div className="contact-hero__actions">
            <Link className="button-primary" href="#contact-options">View contact options <span aria-hidden="true">↓</span></Link>
            <Link className="button-secondary" href="/clubs">Find a training club <span aria-hidden="true">→</span></Link>
          </div>
          <div className="contact-hero__note"><span aria-hidden="true">01</span><p>Club-specific questions are best handled by the listed training location.</p></div>
        </div>
        <aside aria-labelledby="contact-location-title" className="contact-location-card">
          <div className="contact-location-card__top"><ContactIcon name="location" /><span>Ranchi · Jharkhand</span></div>
          <div className="contact-location-card__copy">
            <p className="eyebrow">Visit the association</p>
            <h2 id="contact-location-title">Find us in Ranchi.</h2>
            <p>{profile?.address ?? "The public address will appear here once confirmed."}</p>
          </div>
          {profile?.directionsUrl ? (
            <a className="contact-location-card__link" href={profile.directionsUrl} rel="noopener noreferrer" target="_blank">Open directions <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a>
          ) : <p className="contact-location-card__pending">Directions will appear here once confirmed.</p>}
          <span aria-hidden="true" className="contact-location-card__seal">RDTA</span>
        </aside>
      </header>
      <div className="contact-grid" id="contact-options">
        <PageSection className="contact-card contact-card--association" number="01" label="Association enquiries" title="Contact the association">
          {result.status === "unavailable" ? <p className="form-message" data-kind="warning" role="status">Other association information is temporarily unavailable. Confirmed public contact details are shown below.</p> : null}
          {!hasCommunication ? <><ContentState headingLevel={3} kind="pending" title="Public contact details are being confirmed"><p>Approved association contact details will appear here when they are available.</p></ContentState><p>For training questions, use the club directory to find the relevant location.</p></> : <div className="approved-contact-list">
            {profile?.phoneNumbers.length ? (
              <div className="contact-method contact-method--static contact-method--phone-list">
                <ContactIcon name="phone" />
                <span className="contact-method__copy"><span>Call</span><strong><PhoneNumberLinks numbers={profile.phoneNumbers} /></strong></span>
              </div>
            ) : null}
            {profile?.whatsapp && <a className="contact-method" href={`https://wa.me/${profile.whatsapp.slice(1)}`} rel="noopener noreferrer" target="_blank"><ContactIcon name="whatsapp" /><span className="contact-method__copy"><span>WhatsApp</span><strong>Message the association</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span><span className="sr-only"> (opens in a new tab)</span></a>}
            {profile?.email && <a className="contact-method" href={`mailto:${profile.email}`}><ContactIcon name="email" /><span className="contact-method__copy"><span>Email</span><strong>{profile.email}</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span></a>}
            {profile?.publicContact && <div className="contact-method contact-method--static"><ContactIcon name="info" /><span className="contact-method__copy"><span>Additional contact</span><strong>{profile.publicContact}</strong></span></div>}
            {socials.length > 0 && <div className="contact-social-group"><strong className="contact-social-group__title">Follow the association</strong><div className="contact-social-list">{socials.map(({ icon, label, href }) => <a aria-label={`${label} association page (opens in a new tab)`} className={`contact-social contact-social--${icon}`} href={href} key={label} rel="noopener noreferrer" target="_blank"><ContactIcon name={icon} /><span>{label}</span><span aria-hidden="true" className="contact-method__arrow">↗</span></a>)}</div></div>}
          </div>}
        </PageSection>
        <PageSection className="contact-card contact-card--training" number="02" label="Training and branch details" title="Looking for a class?">
          <p>Each training location has its own details. Browse the club directory to find a branch, check its public information, and contact the right team about classes or joining.</p>
          <Link className="button-primary" href="/clubs">Browse the club directory <span aria-hidden="true">→</span></Link>
          <p className="contact-card__footnote">For schedules and joining details, contact the club directly.</p>
        </PageSection>
      </div>
      <PageSection className="contact-corrections contact-corrections--panel" label="Corrections and privacy" title="Need to correct something?">
        <div className="contact-corrections__copy">
          {profile?.privacyContact ? <p>For corrections or privacy requests, email <a href={`mailto:${profile.privacyContact}`}>{profile.privacyContact}</a>.</p> : <p>A dedicated contact for corrections and privacy requests will be listed here once confirmed.</p>}
          <p>You can also review how association information is handled.</p>
        </div>
        <Link className="text-link" href="/privacy">Read the privacy information <span aria-hidden="true">→</span></Link>
      </PageSection>
    </PageMain>
  );
}
