import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentState, PageSection, SummaryList } from "@/components/public/public-page";
import { HomePhotoRail } from "@/components/public/home-photo-rail";
import { HomeHeroCarousel } from "@/components/public/home-hero-carousel";
import { getPublicCollection, getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";
import { ContactIcon } from "@/components/ui/contact-icon";
import { PhoneNumberLinks } from "@/components/public/phone-number-links";
import { eventStateLabel, getPublicEventList, type PublicEvent } from "@/lib/data/public/activities";
import { formatAssociationDate } from "@/lib/data/public/collection-state";
import { rdtaPhotoArchive } from "@/lib/content/rdta-photo-archive";
import { rdtaHomeHeroPhotos } from "@/lib/content/rdta-home-hero-photos";
import { HomeUpcomingEventsCarousel } from "@/components/public/home-upcoming-events-carousel";
import { AssociationStructuredData } from "@/components/seo/association-structured-data";
import { PublicReveal } from "@/components/public/public-reveal";

const defaultHomeTitle = "Discover taekwondo in Ranchi.";
const defaultHomeDescription = "Explore local training clubs, association events and verified updates from Ranchi District Taekwondo Association.";

export async function generateMetadata(): Promise<Metadata> {
  // Keep search metadata focused on the local query even when the visible hero copy is edited.
  return publicMetadata(
    "/",
    "Taekwondo in Ranchi",
    "Find taekwondo clubs in Ranchi, Jharkhand, plus RDTA events, competition results and verified association contact details.",
  );
}

export default function HomePage() {
  return (
    <div className="home-page">
      <Suspense fallback={null}>
        <AssociationStructuredData />
      </Suspense>
      <Suspense fallback={<HomeHeroVisual title={defaultHomeTitle} description={defaultHomeDescription} />}>
        <HomeHero />
      </Suspense>
      <Suspense fallback={null}>
        <HomeUpcomingEventSpotlight />
      </Suspense>
      <HomePhotoRail photos={rdtaPhotoArchive} />
      <HomeQuickLinks />
      <Suspense fallback={<HomeSectionsLoading />}>
        <HomeDataSections />
      </Suspense>
    </div>
  );
}

async function HomeUpcomingEventSpotlight() {
  const groups = ["ongoing", "started", "upcoming"] as const;
  const groupedEvents = await Promise.all(groups.map(async (group) => {
    const result = await getPublicEventList(group, 1, 24);
    if (result.status !== "available") return [];

    const remainingPages = Math.ceil(result.totalCount / result.pageSize) - 1;
    const laterPages = remainingPages > 0
      ? await Promise.all(Array.from({ length: remainingPages }, (_, index) => getPublicEventList(group, index + 2, result.pageSize)))
      : [];
    const items = [
      ...result.items,
      ...laterPages.flatMap((page) => page.status === "available" ? page.items : []),
    ];
    return items.map((event) => ({ event, status: eventStateLabel(event, result.now) }));
  }));
  const events = groupedEvents.flat()
    .filter(({ event }) => !/\b(?:sample|synthetic|fixture|local test data)\b/i.test(`${event.title} ${event.summary}`))
    .sort((left, right) => {
      const rank = (status: string) => status === "Ongoing" ? 0 : status.startsWith("Started") ? 1 : 2;
      return rank(left.status) - rank(right.status) || eventStartTimestamp(left.event) - eventStartTimestamp(right.event);
    })
    .map(({ event, status }) => {
      const timed = event.date_mode === "timed";
      const start = formatAssociationDate(timed ? event.starts_at : event.start_on, timed);
      const end = formatAssociationDate(timed ? event.ends_at : event.end_on, timed);
      const dateLabel = start ? `${start}${end && end !== start ? ` – ${end}` : ""}${timed ? " · India time" : ""}` : "Dates to be confirmed";
      const isChampionship = event.slug === "4th-bhagwan-birsa-munda-open-national-taekwondo-championship-2026";
      return {
        id: event.id,
        title: event.title,
        summary: event.summary,
        dateLabel,
        venue: event.venue,
        href: `/events/${encodeURIComponent(event.slug)}`,
        imageSrc: isChampionship ? "/images/rdta/events/bhagwan-birsa-munda-championship-2026-card-v4.png" : event.cover_media_id ? `/media/${event.cover_media_id}/medium` : null,
        isChampionship,
        status,
      };
    });
  if (!events.length) return null;
  return <HomeUpcomingEventsCarousel events={events} />;
}

function eventStartTimestamp(event: PublicEvent): number {
  const date = event.date_mode === "timed" ? event.starts_at : event.start_on ? `${event.start_on}T00:00:00+05:30` : null;
  return date ? Date.parse(date) : Number.MAX_SAFE_INTEGER;
}

async function HomeHero() {
  const profileResult = await getPublicSiteProfile();
  const profile = profileResult.profile;
  return <HomeHeroVisual title={profile?.homeHeroTitle ?? defaultHomeTitle} description={profile?.homeHeroDescription ?? defaultHomeDescription} />;
}

function HomeHeroVisual({ title, description }: { title: string; description: string }) {
  return (
    <section aria-labelledby="home-title" className="home-hero">
      <div className="home-hero__inner">
        <PublicReveal>
          <div className="home-hero__copy">
            <p className="eyebrow home-hero__eyebrow"><span aria-hidden="true" /> Ranchi, Jharkhand <span className="eyebrow-divider">/</span> Public information</p>
            <h1 id="home-title">{title}</h1>
            <p className="home-hero__description">{description}</p>
            <div className="home-hero__actions">
              <Link className="button-primary button-primary--large" href="/clubs">Find a training club <span aria-hidden="true">→</span></Link>
              <Link className="button-hero-secondary" href="/about">About RDTA <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
        </PublicReveal>
        <PublicReveal><HomeHeroCarousel photos={[...rdtaHomeHeroPhotos, ...rdtaPhotoArchive]} /></PublicReveal>
      </div>
    </section>
  );
}

function HomeQuickLinks() {
  return (
    <nav aria-label="Explore RDTA" className="home-portal-shortcuts">
      <PublicReveal><Link href="/events">
        <span aria-hidden="true" className="home-portal-shortcuts__icon">
          <svg fill="none" viewBox="0 0 24 24"><rect height="17" rx="2" width="18" x="3" y="5" /><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h6" /></svg>
        </span>
        <span><strong>Events &amp; notices</strong><small>Association dates and updates</small></span>
        <span aria-hidden="true" className="home-portal-shortcuts__arrow">→</span>
      </Link></PublicReveal>
      <PublicReveal><Link href="/achievements">
        <span aria-hidden="true" className="home-portal-shortcuts__icon">
          <svg fill="none" viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 13v5m-4 3h8m-6-3h4" /></svg>
        </span>
        <span><strong>Achievements</strong><small>Results and recognition</small></span>
        <span aria-hidden="true" className="home-portal-shortcuts__arrow">→</span>
      </Link></PublicReveal>
      <PublicReveal><Link href="/contact">
        <span aria-hidden="true" className="home-portal-shortcuts__icon">
          <svg fill="none" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
        </span>
        <span><strong>Contact RDTA</strong><small>Contact options and directions</small></span>
        <span aria-hidden="true" className="home-portal-shortcuts__arrow">→</span>
      </Link></PublicReveal>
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
  const [clubs, notices, achievements, profile] = await Promise.all([
    getPublicCollection("clubs"),
    getPublicCollection("notices"),
    getPublicCollection("achievements"),
    getPublicSiteProfile(),
  ]);
  const association = profile.profile;
  const publicSocialLinks = [
    { icon: "website", label: "Website", url: association?.socialLinks.website },
    { icon: "instagram", label: "Instagram", url: association?.socialLinks.instagram },
    { icon: "facebook", label: "Facebook", url: association?.socialLinks.facebook },
    { icon: "youtube", label: "YouTube", url: association?.socialLinks.youtube },
  ].filter((item): item is { icon: "website" | "instagram" | "facebook" | "youtube"; label: string; url: string } => typeof item.url === "string" && item.url.length > 0);
  const hasAssociationContact = Boolean(association?.phoneNumbers.length || association?.whatsapp || association?.email || association?.publicContact || association?.address || association?.directionsUrl || publicSocialLinks.length);
  const highlights = [
    { label: "Notices", href: "/notices", result: notices },
    { label: "Achievements", href: "/achievements", result: achievements },
  ].filter((entry) => entry.result.status === "available" && entry.result.items.length > 0);

  return (
    <>
      <PageSection className="home-discovery section-band" label="Training locations" number="01" title="Find a taekwondo club near you">
        <PublicReveal><div className="discovery-grid">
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
        </div></PublicReveal>
      </PageSection>

      <section aria-labelledby="home-about-title" className="home-about-band">
        <div className="home-about-band__inner">
          <PublicReveal><div className="home-about-band__lead">
            <p className="eyebrow">About the association</p>
            <h2 id="home-about-title">{association?.mission ? "Our association" : "A public profile, prepared with care."}</h2>
            {association?.mission && <p>{association.mission}</p>}
          </div></PublicReveal>
          <PublicReveal><div className="home-about-band__copy">
            <p>{profile.status === "available" && profile.profile?.about ? profile.profile.about : "The association overview and confirmed public details are being prepared for publication."}</p>
            <Link className="text-link" href="/about">Read about the association <span aria-hidden="true">→</span></Link>
          </div></PublicReveal>
        </div>
      </section>

      {highlights.length > 0 ? (
        <PageSection className="home-highlights section-band" label="Approved updates" number="03" title="What’s happening">
          <div className="home-highlight-groups">
            {highlights.map((highlight) => (
              <PublicReveal key={highlight.href}><section className="home-highlight">
                <div className="home-highlight__head"><h3>{highlight.label}</h3><Link className="text-link" href={highlight.href}>See all <span aria-hidden="true">→</span></Link></div>
                <SummaryList headingLevel={3} items={highlight.result.status === "available" ? highlight.result.items.slice(0, 2) : []} />
              </section></PublicReveal>
            ))}
          </div>
        </PageSection>
      ) : null}

      <section aria-labelledby="home-contact-title" className={`home-contact-band${hasAssociationContact ? "" : " home-contact-band--simple"}`}>
        <PublicReveal><div className="home-contact-band__intro"><p className="eyebrow">Need a starting point?</p><h2 id="home-contact-title">Choose the right place to ask.</h2><p>Find training locations or use the association’s approved contact details.</p><div className="home-contact-band__actions"><Link className="button-secondary" href="/clubs">Browse club information</Link><Link className="text-link" href="/contact">Contact options <span aria-hidden="true">→</span></Link></div></div></PublicReveal>
        {hasAssociationContact && <PublicReveal><div className="home-contact-band__details" role="group" aria-label="Association contact information">
          {association?.associationName && <p className="home-contact-band__name">{association.associationName}</p>}
          <div className="home-contact-band__channels">
            {association?.phoneNumbers.length ? <div className="contact-method contact-method--static contact-method--phone-list"><ContactIcon name="phone" /><span className="contact-method__copy"><span>Call the association</span><strong><PhoneNumberLinks numbers={association.phoneNumbers} /></strong></span></div> : null}
            {association?.whatsapp && <a className="contact-method" href={`https://wa.me/${association.whatsapp.slice(1)}`} rel="noopener noreferrer" target="_blank"><ContactIcon name="whatsapp" /><span className="contact-method__copy"><span>WhatsApp</span><strong>Send a message</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span><span className="sr-only"> (opens in a new tab)</span></a>}
            {association?.email && <a className="contact-method" href={`mailto:${association.email}`}><ContactIcon name="email" /><span className="contact-method__copy"><span>Email</span><strong>{association.email}</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span></a>}
            {association?.address && <div className="contact-method contact-method--static"><ContactIcon name="location" /><span className="contact-method__copy"><span>Address</span><strong>{association.address}</strong></span></div>}
            {association?.publicContact && <div className="contact-method contact-method--static"><ContactIcon name="info" /><span className="contact-method__copy"><span>Additional contact</span><strong>{association.publicContact}</strong></span></div>}
            {association?.directionsUrl && <a className="contact-method" href={association.directionsUrl} rel="noopener noreferrer" target="_blank"><ContactIcon name="directions" /><span className="contact-method__copy"><span>Visit the association</span><strong>Open directions</strong></span><span aria-hidden="true" className="contact-method__arrow">↗</span><span className="sr-only"> (opens in a new tab)</span></a>}
          </div>
          {publicSocialLinks.length > 0 && <div className="contact-social-group"><strong className="contact-social-group__title">Follow the association</strong><div className="contact-social-list">{publicSocialLinks.map(({ icon, label, url }) => <a aria-label={`${label} association page (opens in a new tab)`} className={`contact-social contact-social--${icon}`} href={url} key={label} rel="noopener noreferrer" target="_blank"><ContactIcon name={icon} /><span>{label}</span><span aria-hidden="true" className="contact-method__arrow">↗</span></a>)}</div></div>}
        </div></PublicReveal>}
      </section>
    </>
  );
}
