import { formatPublicPhone } from "@/lib/domain/site-settings";
import Link from "next/link";
import { AssociationLogo } from "@/components/ui/association-logo";
import { associationContactAction, validE164 } from "@/lib/domain/clubs";
import type { PublicSiteProfile } from "@/lib/data/public/public-content";

export function SiteFooter({ profile = null }: { profile?: PublicSiteProfile | null }) {
  const contact = associationContactAction(profile?.publicContact ?? (profile?.phoneNumbers.length ? null : profile?.phone ?? profile?.email));
  const whatsapp = validE164(profile?.whatsapp);
  const socialLinks = [
    { label: "Instagram", url: profile?.socialLinks.instagram },
    { label: "Facebook", url: profile?.socialLinks.facebook },
  ].filter((item): item is { label: string; url: string } => typeof item.url === "string");
  return (
    <footer className="site-footer public-footer">
      <div className="public-footer__inner">
        <div className="public-footer__identity">
          <div className="public-footer__brand">
            <AssociationLogo className="association-logo--footer" />
            <p className="public-footer__name">{profile?.associationName ?? "Ranchi District Taekwondo Association"}</p>
          </div>
          <p>Taekwondo · Ranchi, Jharkhand</p>
          {profile?.address && <p>{profile.address}</p>}
          {profile?.directionsUrl && <p><a href={profile.directionsUrl} rel="noopener noreferrer" target="_blank">Directions to the association <span className="sr-only">(opens in a new tab)</span></a></p>}
          {profile?.phoneNumbers.map((phone, index) => <p className="public-footer__phone" key={phone}><span>{index === 0 ? "Primary" : index === 1 ? "Alternative" : `Additional ${index}`} contact: </span><a aria-label={`Call ${phone}`} href={`tel:${phone}`}>Call {formatPublicPhone(phone)}</a><a aria-label={`WhatsApp ${phone} (opens in a new tab)`} href={`https://wa.me/${phone.slice(1)}`} rel="noopener noreferrer" target="_blank">WhatsApp <span className="sr-only">(opens in a new tab)</span></a></p>)}
          {profile?.email && <p><a aria-label={`Email the association at ${profile.email}`} href={`mailto:${profile.email}`}>{profile.email}</a></p>}
          {contact && <p><a href={contact.href}>{contact.label}</a></p>}
          {whatsapp && <p><a href={`https://wa.me/${whatsapp.slice(1)}`} rel="noreferrer" target="_blank">WhatsApp association contact</a></p>}
        </div>
        <nav aria-label="Footer navigation" className="public-footer__links">
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/member/sign-in">Visitor sign in</Link>
          {profile?.privacyContact && <a href={`mailto:${profile.privacyContact}`}>Privacy/corrections</a>}
          {socialLinks.map(({ label, url }) => <a aria-label={`${label} association page (opens in a new tab)`} href={url} key={label} rel="noopener noreferrer" target="_blank">{label}<span className="sr-only"> (opens in a new tab)</span></a>)}
        </nav>
        <p className="public-footer__note">{profile ? "Approved association information." : "Public information is being prepared for review."}</p>
      </div>
    </footer>
  );
}
