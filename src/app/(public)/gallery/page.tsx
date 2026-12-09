import { ModuleLanding } from "@/components/public/module-landing";
import { getPublicEvent } from "@/lib/data/public/activities";
import { getPublicClubDetail } from "@/lib/data/public/clubs";
import { getPublicGallery, getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";
import { RdtaPhotoArchiveGrid } from "@/components/public/rdta-photo-archive-grid";
import { rdtaLocalOpeningGallery } from "@/lib/content/rdta-local-opening-gallery";
import { rdtaLocalCompetitionGallery } from "@/lib/content/rdta-local-competition-gallery";

export const metadata = publicMetadata("/gallery", "Ranchi Taekwondo Photos", "View RDTA taekwondo training, competition and community photos from Ranchi, Jharkhand.");

const openNationalSlug = "3rd-bhagwan-birsa-munda-open-national-taekwondo-2024";
const pressClubEventSlug = "1st-bhagwan-birsa-munda-ranchi-district-taekwondo-championship-2023";
const upcomingChampionshipGalleryTitle = "4th Bhagwan Birsa Munda Open National Taekwondo Championship 2026";
const removedOpeningStagePhotoTitle = "Opening ceremony · Event stage";
const hiddenCompetitionGalleryKeys = new Set([
  "ranchi-event-2026-competition-hall",
  "ranchi-event-2026-announcing-desk",
  "ranchi-event-2026-officials-table",
]);
const archiveDetails: Record<string, { meta: string; href?: string }> = {
  "9th B.K. Birla trophy presentation": { meta: "November 2026 · RDTA photo archive", href: "/events/9th-bk-birla-ranchi-district-inter-school-taekwondo-2026" },
  "9th B.K. Birla championship closing group": { meta: "November 2026 · RDTA photo archive", href: "/events/9th-bk-birla-ranchi-district-inter-school-taekwondo-2026" },
  "9th B.K. Birla championship opening": { meta: "31 October 2026 · RDTA photo archive", href: "/events/9th-bk-birla-ranchi-district-inter-school-taekwondo-2026" },
  "RDTA belt and certificate distribution": { meta: "4 October 2026 · RDTA photo archive" },
  "Ranchi team at the Srinagar India Open": { meta: "30 May–2 June 2026 · RDTA photo archive", href: "/achievements/ranchi-medals-ptf-india-open-srinagar-2026" },
  "International Yoga Day at Press Club Centre": { meta: "21 June 2026 · RDTA photo archive", href: "/clubs/ranchi-press-club-taekwondo-centre" },
  "National referee seminar in Lohardaga": { meta: "7–9 November 2025 · RDTA photo archive" },
  "RDTA training group": { meta: "18 October 2025 · RDTA photo archive" },
  "8th B.K. Birla inter-school championship": { meta: "October 2025 · RDTA photo archive", href: "/achievements/sbps-overall-champion-8th-bk-birla-taekwondo-2025" },
  "Khelo Jharkhand school taekwondo championship": { meta: "October 2025 · RDTA photo archive" },
  "DAV State Level Taekwondo Competition": { meta: "August 2025 · Photo posted · RDTA photo archive" },
};

export default async function GalleryPage({ searchParams }: PageProps<"/gallery">) {
  const { page } = await searchParams;
  const pageNumber = typeof page === "string" && /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1;
  const [gallery, site, kanke, pressClub, championship, pressClubEvent] = await Promise.all([
    getPublicGallery(pageNumber),
    getPublicSiteProfile(),
    getPublicClubDetail("kanke-road-taekwondo-club"),
    getPublicClubDetail("ranchi-press-club-taekwondo-centre"),
    getPublicEvent(openNationalSlug),
    getPublicEvent(pressClubEventSlug),
  ]);
  const archiveOrder = Object.keys(archiveDetails);
  const openingEventDetails = new Map(
    rdtaLocalOpeningGallery.map(({ title, detail, meta }) => [title, { detail, meta }] as const),
  );
  const hasPublishedOpeningPhotos = gallery.status === "available"
    && gallery.items.some(item => item.title.startsWith("Opening ceremony ·"));
  const isFirstPage = pageNumber === 1;
  const canShowUserEventPhotos = isFirstPage && (gallery.status === "available" || process.env.NODE_ENV === "development");
  const localOpeningPreview = canShowUserEventPhotos && !hasPublishedOpeningPhotos ? rdtaLocalOpeningGallery : [];
  const localCompetitionPreview = canShowUserEventPhotos
    ? rdtaLocalCompetitionGallery.filter(localItem => gallery.status !== "available"
      || !gallery.items.some(item => item.key === localItem.key || item.title === localItem.title))
    : [];
  const localEventPreview = [...localCompetitionPreview, ...localOpeningPreview];
  const galleryWithLocalPreview = gallery.status === "available"
    ? { ...gallery, items: [...localEventPreview, ...gallery.items] }
    : localEventPreview.length > 0
      ? { status: "available" as const, items: localEventPreview, hasNext: false }
      : gallery;
  const enrichedGallery = galleryWithLocalPreview.status === "available" ? {
    ...galleryWithLocalPreview,
    items: galleryWithLocalPreview.items
      .filter(item => !hiddenCompetitionGalleryKeys.has(item.key))
      .filter(item => item.title.toLocaleLowerCase() !== upcomingChampionshipGalleryTitle.toLocaleLowerCase())
      .filter(item => item.title.toLocaleLowerCase() !== removedOpeningStagePhotoTitle.toLocaleLowerCase())
      .map(item => ({ ...item, ...archiveDetails[item.title], ...openingEventDetails.get(item.title) }))
      .sort((first, second) => archiveOrder.indexOf(first.title) - archiveOrder.indexOf(second.title)),
  } : galleryWithLocalPreview;
  const profile = site.status === "available" ? site.profile : null;
  const club = kanke.status === "found" && kanke.club.state === "active" ? kanke.club : null;
  const locationLinks: { label: string; href: string }[] = [];
  if (profile?.directionsUrl) locationLinks.push({ label: "View the association location", href: profile.directionsUrl });
  if (club?.contacts.directions && club.contacts.directions !== profile?.directionsUrl) {
    locationLinks.push({ label: `View ${club.name} on the map`, href: club.contacts.directions });
  }
  if (pressClub.status === "found" && pressClub.club.state === "active" && pressClub.club.contacts.directions) {
    locationLinks.push({ label: "View the Ranchi Press Club Centre on the map", href: pressClub.club.contacts.directions });
  }
  const googleMapsUrl = profile?.directionsUrl ?? "https://www.google.com/maps/search/?api=1&query=Ranchi%20District%20Taekwondo%20Association%2C%20Dhurwa%2C%20Ranchi";
  return <ModuleLanding afterGallery={<RdtaPhotoArchiveGrid mapUrl={googleMapsUrl} />} gallery={enrichedGallery} page={pageNumber} copy={{
    current: "Gallery",
    eyebrow: "Ranchi District Taekwondo Association",
    title: "Stories from the mat, across Ranchi.",
    description: "From the first stance to the final round, browse the training, competition and community moments that make up taekwondo in Ranchi.",
    emptyTitle: "No additional photos are published yet",
    emptyCopy: "The RDTA photo archive is shown above. Additional photos published through the admin gallery will appear here.",
    sources: [
      {
        title: "RDTA photo sources",
        links: [
          { label: "8th B.K. Birla inter-school championship on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DQEyKxSCY09/" },
          { label: "Khelo Jharkhand school taekwondo championship on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DPozgAlEvBG/" },
          { label: "DAV State Level Taekwondo Competition on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DNzWd1jUgDk/" },
          { label: "Trophy presentation on RDTA Facebook", href: "https://www.facebook.com/photo/?fbid=1760208702772006" },
          { label: "Srinagar India Open on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/Dax_4RciX_o/" },
          { label: "Lohardaga referee seminar on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DQ1sMNNCcVR/" },
          { label: "Training group on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DP9LVfhCSnm/" },
          { label: "9th B.K. Birla championship closing group on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DfjWNwtmgck/" },
          { label: "9th B.K. Birla championship opening on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DfKmh83ibfx/" },
          { label: "Belt and certificate distribution on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DeE4OCuphqV/" },
          { label: "Press Club International Yoga Day session on RDTA Instagram", href: "https://www.instagram.com/rdta_official/p/DZ46FwyCfwf/" },
        ],
      },
      {
        title: "Press coverage",
        links: [
          { label: "9th B.K. Birla championship results · Munadi Live", href: "https://munadilive.com/sarala-birla-school-overall-champion-taekwondo-championship-ranchi-2026/" },
          { label: "Ranchi athletes’ medals at the Srinagar India Open · Samridh Jharkhand", href: "https://samridhjharkhand.com/state/jharkhand/ranchi/ranchi-jharkhand-taekwondo-gold-srinagar-news/article-22774" },
          { label: "Ranchi’s runner-up finish at the 26th Jharkhand State Championship · Social News Search", href: "https://socialnewssearch.com/ranchi-taekwondo-team-finished-as-runners-up-with-25-gold-medals/" },
          { label: "8th B.K. Birla championship results · Dainik Bharat 24", href: "https://dainikbharat24.com/sarala-birla-public-school-became-the-overall-champion/" },
          { label: "Khelo Jharkhand school taekwondo medals · Prabhat Khabar", href: "https://www.prabhatkhabar.com/state/jharkhand/jamshedpur/khelo-jharkhand-sgfi-taikwando-championship/amp" },
          { label: "2024 Ranchi district championship · Lens Eye News", href: "https://www.lenseyenews.com/one-day-ranchi-district-taekwondo-competition-concludes-sarala-birla-school-becomes-overall-champion-with-13-gold-medals/" },
          { label: "Ranchi Press Club Taekwondo Centre opening · Johar LIVE", href: "https://www.joharlive.com/news/sanjay-seth-will-give-mat-for-the-ranchi-press-club-taekwondo-center/" },
        ],
      },
      {
        title: "2024 Open National Championship",
        links: [
          { label: "Watch RDTA’s footage of the 3rd Bhagwan Birsa Munda Trophy", href: "https://www.youtube.com/watch?v=lPsgTTSzL8g" },
          ...(championship.status === "found" ? [{ label: "View championship details", href: `/events/${openNationalSlug}`, internal: true }] : []),
        ],
      },
      {
        title: "Ranchi Press Club archive",
        links: [
          { label: "Watch a past taekwondo practice session", href: "https://www.youtube.com/watch?v=2JHJHqqZYUc" },
          { label: "Watch the taekwondo centre opening", href: "https://www.youtube.com/watch?v=ncHCA7qP4VQ" },
          ...(pressClubEvent.status === "found" ? [{ label: "View the May 2023 district championship at Ranchi Press Club", href: `/events/${pressClubEventSlug}`, internal: true }] : []),
        ],
      },
      ...(profile?.socialLinks.youtube ? [{ title: "More RDTA videos", links: [{ label: "RDTA YouTube channel", href: profile.socialLinks.youtube }] }] : []),
      ...(locationLinks.length ? [{ title: "Location listings", links: locationLinks }] : []),
    ],
  }} />;
}
