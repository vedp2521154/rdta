import { formatPublicPhone } from "@/lib/domain/site-settings";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { ContentState, PageSection, SummaryList } from "@/components/public/public-page";
import { getPublicCollection, getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata = publicMetadata(
  "/",
  "Explore Taekwondo in Ranchi",
  "Find public training-club information and verified association updates from Ranchi District Taekwondo Association.",
);

export default function HomePage() {
  return (
    <div className="home-page">
      <HomeHero />
      <Suspense fallback={<HomeSectionsLoading />}>
        <HomeDataSections />
      </Suspense>
    </div>
  );
}

function HomeHero() {
  return (
    <section aria-labelledby="home-title" className="home-hero">
      <div aria-hidden="true" className="home-hero__media">
        <Image
          alt=""
          className="home-hero__image"
          fill
          preload
          sizes="(max-width: 600px) 82vw, (max-width: 1100px) 28rem, (min-width: 2134px) 60rem, 45vw"
          src="/images/taekwondo-gear.webp"
        />
        <span className="home-hero__wash home-hero__wash--copy" />
        <span className="home-hero__wash home-hero__wash--top" />
        <span className="home-hero__wash home-hero__wash--edge" />
        <span className="home-hero__wash home-hero__wash--bottom" />
      </div>
      <div className="home-hero__inner">
        <div className="home-hero__copy">
          <p className="eyebrow home-hero__eyebrow"><span aria-hidden="true" /> Ranchi, Jharkhand <span className="eyebrow-divider">/</span> Taekwondo</p>
          <h1 id="home-title">Find your next step in taekwondo.</h1>
          <p className="home-hero__description">A public starting point for verified training information and association updates in Ranchi.</p>
          <div className="home-hero__actions">
            <Link className="button-primary button-primary--large" href="/clubs">Find a training club <span aria-hidden="true">→</span></Link>
            <Link className="button-hero-secondary" href="/events">View events and notices <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="home-hero__bottom">
        <div className="home-hero__bottom-inner"><span>LOCAL INFORMATION</span><span>FOR THE RANCHI COMMUNITY</span></div>
      </div>
    </section>
  );
}

function HomeSectionsLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="home-sections-loading">
      <span className="eyebrow">Ranchi District Taekwondo Association</span>
      <p>Loading approved public information…</p>
      <span aria-hidden="true" className="home-sections-loading__rule" />
    </div>
  );
}

async function HomeDataSections() {
  const [clubs, events, notices, achievements, profile] = await Promise.all([
    getPublicCollection("clubs"),
    getPublicCollection("events"),
    getPublicCollection("notices"),
    getPublicCollection("achievements"),
    getPublicSiteProfile(),
  ]);
  const association = profile.status === "available" ? profile.profile : null;
  const publicSocialLinks = [
    { label: "Instagram", url: association?.socialLinks.instagram },
    { label: "Facebook", url: association?.socialLinks.facebook },
  ].filter((item): item is { label: string; url: string } => typeof item.url === "string");
  const hasAssociationContact = Boolean(association?.phoneNumbers.length || association?.email || association?.address || association?.directionsUrl || publicSocialLinks.length);
  const highlights = [
    { label: "Events", href: "/events", result: events },
    { label: "Notices", href: "/notices", result: notices },
    { label: "Achievements", href: "/achievements", result: achievements },
  ].filter((entry) => entry.result.status === "available" && entry.result.items.length > 0);

  return (
    <>
      <PageSection className="home-discovery section-band" label="Start with the directory" number="01" title="Find a place to train">
        <div className="discovery-grid">
          <div>
            <p className="section-lead">Browse public club information for Ranchi and find the right contact for your next question.</p>
            <Link className="button-primary" href="/clubs">Explore clubs <span aria-hidden="true">→</span></Link>
          </div>
          {clubs.status === "available" && clubs.items.length > 0 ? <div className="discovery-listing"><SummaryList headingLevel={3} items={clubs.items} /></div> : null}
          {clubs.status === "unavailable" ? (
            <div className="discovery-listing">
              <ContentState headingLevel={3} kind="unavailable" title="Club information isn’t available right now"><p>Please check again shortly. For association enquiries, see the current contact options.</p><Link className="text-link" href="/contact">Contact options <span aria-hidden="true">→</span></Link></ContentState>
            </div>
          ) : null}
        </div>
      </PageSection>

      <section aria-labelledby="home-about-title" className="home-about-band">
        <div className="home-about-band__inner">
          <p className="eyebrow">About the association</p>
          <h2 id="home-about-title">{association?.mission ? "Our association" : "A public profile, prepared with care."}</h2>
          {association?.mission && <p>{association.mission}</p>}
          <p>{profile.status === "available" && profile.profile?.about ? profile.profile.about : "The association overview and confirmed public details are being prepared for publication."}</p>
          <Link className="text-link" href="/about">Read about the association <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      {highlights.length > 0 ? (
        <PageSection className="home-highlights section-band" label="Approved updates" number="03" title="What’s happening">
          <div className="home-highlight-groups">
            {highlights.map((highlight) => (
              <section className="home-highlight" key={highlight.href}>
                <div className="home-highlight__head"><h3>{highlight.label}</h3><Link className="text-link" href={highlight.href}>See all <span aria-hidden="true">→</span></Link></div>
                <SummaryList headingLevel={3} items={highlight.result.status === "available" ? highlight.result.items.slice(0, 2) : []} />
              </section>
            ))}
          </div>
        </PageSection>
      ) : null}

      <section aria-labelledby="home-member-title" className="home-member-band">
        <div>
          <p className="eyebrow">Registered visitor area</p>
          <h2 id="home-member-title">Already have a visitor account?</h2>
          <p>Sign in to see information RDTA may approve for registered visitors. Public club and event information stays open to everyone.</p>
        </div>
        <Link className="button-secondary" href="/member/sign-in">Visitor sign in <span aria-hidden="true">→</span></Link>
      </section>

      <section className={`home-contact-band${hasAssociationContact ? "" : " home-contact-band--simple"}`}>
        <div><p className="eyebrow">Need a starting point?</p><h2>Choose the right place to ask.</h2><p>Find training locations or use the association’s approved contact details.</p></div>
        {hasAssociationContact && <div className="home-contact-band__details" role="group" aria-label="Association contact information">
          {association?.associationName && <strong>{association.associationName}</strong>}
          {association?.phoneNumbers.map((phone, index) => <p key={phone}><strong>{index === 0 ? "Primary" : index === 1 ? "Alternative" : `Additional ${index}`}:</strong> <a aria-label={`Call ${phone}`} href={`tel:${phone}`}>Call</a> · <a aria-label={`WhatsApp ${phone} (opens in a new tab)`} href={`https://wa.me/${phone.slice(1)}`} rel="noopener noreferrer" target="_blank">WhatsApp<span className="sr-only"> (opens in a new tab)</span></a><span className="home-contact-band__number"> {formatPublicPhone(phone)}</span></p>)}
          {association?.email && <p><strong>Email:</strong> <a href={`mailto:${association.email}`}>{association.email}</a></p>}
          {association?.address && <p><strong>Address:</strong> {association.address}</p>}
          {association?.directionsUrl && <p><a className="button-secondary" href={association.directionsUrl} rel="noopener noreferrer" target="_blank">Get directions <span className="sr-only">(opens in a new tab)</span></a></p>}
          {publicSocialLinks.length > 0 && <p className="home-contact-band__social">{publicSocialLinks.map(({ label, url }) => <a aria-label={`${label} association page (opens in a new tab)`} href={url} key={label} rel="noopener noreferrer" target="_blank">{label}<span className="sr-only"> (opens in a new tab)</span></a>)}</p>}
        </div>}
        <div className="home-contact-band__actions"><Link className="button-secondary" href="/clubs">Browse club information</Link><Link className="text-link" href="/contact">Contact options <span aria-hidden="true">→</span></Link></div>
      </section>
    </>
  );
}
