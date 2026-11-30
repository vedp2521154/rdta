import Link from "next/link";
import { AssociationLogo } from "@/components/ui/association-logo";
import { associationContactAction, validE164 } from "@/lib/domain/clubs";
import type { PublicSiteProfile } from "@/lib/data/public/public-content";
import { ContactIcon } from "@/components/ui/contact-icon";
import { PhoneNumberLinks } from "@/components/public/phone-number-links";

export function SiteFooter({ profile = null, logoSrc }: { profile?: PublicSiteProfile | null; logoSrc?: string | null }) {
  const contact = associationContactAction(profile?.publicContact);
  const whatsapp = validE164(profile?.whatsapp);
  const socialLinks = [
    { icon: "website", label: "Website", url: profile?.socialLinks.website },
    { icon: "instagram", label: "Instagram", url: profile?.socialLinks.instagram },
    { icon: "facebook", label: "Facebook", url: profile?.socialLinks.facebook },
    { icon: "youtube", label: "YouTube", url: profile?.socialLinks.youtube },
  ].filter((item): item is { icon: "website" | "instagram" | "facebook" | "youtube"; label: string; url: string } => typeof item.url === "string" && item.url.length > 0);
  return (
    <footer className="site-footer public-footer">
      <div className="public-footer__inner">
        <div className="public-footer__identity">
          <div className="public-footer__brand">
            <AssociationLogo className="association-logo--footer" src={logoSrc} alt="" />
            <p className="public-footer__name">{profile?.associationName ?? "Ranchi District Taekwondo Association"}</p>
          </div>
          <p>Taekwondo · Ranchi, Jharkhand</p>
          {profile?.address && <p className="public-footer__contact-line"><ContactIcon name="location" /><span>{profile.address}</span></p>}
          {profile?.directionsUrl && <p className="public-footer__contact-line"><ContactIcon name="directions" /><a href={profile.directionsUrl} rel="noopener noreferrer" target="_blank">Directions to the association <span className="sr-only">(opens in a new tab)</span></a></p>}
          {profile?.phoneNumbers.length ? <p className="public-footer__contact-line"><ContactIcon name="phone" /><span className="public-footer__phone-list"><strong>Call</strong> <PhoneNumberLinks numbers={profile.phoneNumbers} /></span></p> : null}
          {profile?.email && <p className="public-footer__contact-line"><ContactIcon name="email" /><a aria-label={`Email the association at ${profile.email}`} href={`mailto:${profile.email}`}>{profile.email}</a></p>}
          {contact && <p className="public-footer__contact-line"><ContactIcon name="phone" /><a href={contact.href}>{contact.label}</a></p>}
          {whatsapp && <p className="public-footer__contact-line"><ContactIcon name="whatsapp" /><a href={`https://wa.me/${whatsapp.slice(1)}`} rel="noopener noreferrer" target="_blank">Message on WhatsApp<span className="sr-only"> (opens in a new tab)</span></a></p>}
        </div>
        <nav aria-label="Footer navigation" className="public-footer__links">
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link>
          {profile?.privacyContact && <a href={`mailto:${profile.privacyContact}`}>Privacy/corrections</a>}
          {socialLinks.map(({ icon, label, url }) => <a aria-label={`${label} association page (opens in a new tab)`} className={`public-footer__social-link contact-social contact-social--${icon}`} href={url} key={label} rel="noopener noreferrer" target="_blank"><ContactIcon name={icon} /><span>{label}</span><span className="sr-only"> (opens in a new tab)</span></a>)}
        </nav>
        <p className="public-footer__note">{profile ? "Approved association information." : "Public information is being prepared for review."}</p>
      </div>
    </footer>
  );
}
