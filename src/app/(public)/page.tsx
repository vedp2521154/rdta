import type { Metadata } from "next";
import { formatPublicPhone } from "@/lib/domain/site-settings";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { ContentState, PageSection, SummaryList } from "@/components/public/public-page";
import { HomePhotoRail } from "@/components/public/home-photo-rail";
import { getPublicCollection, getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";

const homeHeroFallbackPhoto = {
  src: "/images/taekwondo-equipment-illustration.webp",
  alt: "Taekwondo uniform, belt and practice targets on a navy background.",
};

const defaultHomeTitle = "Discover taekwondo in Ranchi.";
const defaultHomeDescription = "Explore local training clubs, association events and verified updates from Ranchi District Taekwondo Association.";

export async function generateMetadata(): Promise<Metadata> {
  const result = await getPublicSiteProfile();
  return publicMetadata(
    "/",
    result.profile?.homeHeroTitle ?? "Explore Taekwondo in Ranchi",
    result.profile?.homeHeroDescription ?? "Find public training-club information and verified association updates from Ranchi District Taekwondo Association.",
  );
}

export default function HomePage() {
  return (
    <div className="home-page">
      <Suspense fallback={<HomeHeroVisual photo={homeHeroFallbackPhoto} fromGallery={false} />}>
        <HomeHero />
      </Suspense>
      <Suspense fallback={null}>
        <HomePhotoRailData />
      </Suspense>
      <HomeQuickLinks />
      <Suspense fallback={<HomeSectionsLoading />}>
        <HomeDataSections />
      </Suspense>
    </div>
  );
}

async function HomePhotoRailData() {
  const gallery = await getPublicCollection("gallery");
  if (gallery.status !== "available") return null;

  const photos = gallery.items.flatMap(({ key, title, photo }) => photo ? [{ key, title, photo }] : []);
  return <HomePhotoRail photos={photos} />;
}

async function HomeHero() {
  const [gallery, profileResult] = await Promise.all([getPublicCollection("gallery"), getPublicSiteProfile()]);
  const profile = profileResult.profile;
  const photo = gallery.status === "available"
    ? gallery.items.find((item) => item.photo && /\b(?:athletes|students)\b.*\b(?:medal|troph|championship)\b/i.test(item.photo.alt))?.photo
      ?? gallery.items.find((item) => item.photo)?.photo
    : undefined;

  return <HomeHeroVisual
    photo={photo ?? homeHeroFallbackPhoto}
    fromGallery={Boolean(photo)}
    title={profile?.homeHeroTitle ?? defaultHomeTitle}
    description={profile?.homeHeroDescription ?? defaultHomeDescription}
  />;
}

function HomeHeroVisual({ photo, fromGallery, title = defaultHomeTitle, description = defaultHomeDescription }: {
  photo: { src: string; alt: string }; fromGallery: boolean; title?: string; description?: string;
}) {
  return (
    <section aria-labelledby="home-title" className="home-hero">
      <div className="home-hero__inner">
        <div className="home-hero__copy">
          <p className="eyebrow home-hero__eyebrow"><span aria-hidden="true" /> Ranchi, Jharkhand <span className="eyebrow-divider">/</span> Public information</p>
          <h1 id="home-title">{title}</h1>
          <p className="home-hero__description">{description}</p>
          <div className="home-hero__actions">
            <Link className="button-primary button-primary--large" href="/clubs">Find a training club <span aria-hidden="true">→</span></Link>
            <Link className="button-hero-secondary" href="/about">About RDTA <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
        <figure className="home-hero__media">
          <Image
            alt={photo.alt}
            className="home-hero__image"
            fill
            preload
            sizes="(max-width: 900px) calc(100vw - 2rem), (max-width: 1440px) 44vw, 38rem"
            src={photo.src}
          />
          <figcaption className="home-hero__photo-caption">
            <span>{fromGallery ? "From the RDTA gallery" : "Ranchi District Taekwondo Association"}</span>
            <Link href="/gallery">View event photos <span aria-hidden="true">↗</span></Link>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function HomeQuickLinks() {
  return (
    <nav aria-label="Explore RDTA" className="home-portal-shortcuts">
      <Link href="/events">
        <span aria-hidden="true" className="home-portal-shortcuts__icon">
          <svg fill="none" viewBox="0 0 24 24"><rect height="17" rx="2" width="18" x="3" y="5" /><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h6" /></svg>
        </span>
        <span><strong>Events &amp; notices</strong><small>Association dates and updates</small></span>
        <span aria-hidden="true" className="home-portal-shortcuts__arrow">→</span>
      </Link>
      <Link href="/achievements">
        <span aria-hidden="true" className="home-portal-shortcuts__icon">
          <svg fill="none" viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 13v5m-4 3h8m-6-3h4" /></svg>
        </span>
        <span><strong>Achievements</strong><small>Results and recognition</small></span>
        <span aria-hidden="true" className="home-portal-shortcuts__arrow">→</span>
      </Link>
      <Link href="/contact">
        <span aria-hidden="true" className="home-portal-shortcuts__icon">
          <svg fill="none" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
        </span>
        <span><strong>Contact RDTA</strong><small>Contact options and directions</small></span>
        <span aria-hidden="true" className="home-portal-shortcuts__arrow">→</span>
      </Link>
    </nav>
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
  const association = profile.profile;
  const publicSocialLinks = [
    { label: "Instagram", url: association?.socialLinks.instagram },
    { label: "Facebook", url: association?.socialLinks.facebook },
    { label: "YouTube", url: association?.socialLinks.youtube },
  ].filter((item): item is { label: string; url: string } => typeof item.url === "string");
  const hasAssociationContact = Boolean(association?.phoneNumbers.length || association?.whatsapp || association?.email || association?.address || association?.directionsUrl || publicSocialLinks.length);
  const highlights = [
    { label: "Events", href: "/events", result: events },
    { label: "Notices", href: "/notices", result: notices },
    { label: "Achievements", href: "/achievements", result: achievements },
  ].filter((entry) => entry.result.status === "available" && entry.result.items.length > 0);

  return (
    <>
      <PageSection className="home-discovery section-band" label="Training locations" number="01" title="Find a taekwondo club near you">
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
          <div className="home-about-band__lead">
            <p className="eyebrow">About the association</p>
            <h2 id="home-about-title">{association?.mission ? "Our association" : "A public profile, prepared with care."}</h2>
            {association?.mission && <p>{association.mission}</p>}
          </div>
          <div className="home-about-band__copy">
            <p>{profile.status === "available" && profile.profile?.about ? profile.profile.about : "The association overview and confirmed public details are being prepared for publication."}</p>
            <Link className="text-link" href="/about">Read about the association <span aria-hidden="true">→</span></Link>
          </div>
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

      <section className={`home-contact-band${hasAssociationContact ? "" : " home-contact-band--simple"}`}>
        <div><p className="eyebrow">Need a starting point?</p><h2>Choose the right place to ask.</h2><p>Find training locations or use the association’s approved contact details.</p></div>
        {hasAssociationContact && <div className="home-contact-band__details" role="group" aria-label="Association contact information">
          {association?.associationName && <strong>{association.associationName}</strong>}
          {association?.phoneNumbers.map((phone) => <p key={phone}><a href={`tel:${phone}`}>Call {formatPublicPhone(phone)}</a></p>)}
          {association?.whatsapp && <p><a href={`https://wa.me/${association.whatsapp.slice(1)}`} rel="noopener noreferrer" target="_blank">Message on WhatsApp<span className="sr-only"> (opens in a new tab)</span></a></p>}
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
