import "server-only";

import { classifyCollection, formatAssociationDate, type CollectionState } from "@/lib/data/public/collection-state";
import { getPublicClubDirectory } from "@/lib/data/public/clubs";
import { getPublicEventList, getPublicNoticeList } from "@/lib/data/public/activities";
import { eventStateLabel } from "@/lib/data/public/activities";
import { api } from "../../../../convex/_generated/api";
import { safeConvexQuery } from "@/lib/convex/server";
import { SiteContentSchema } from "@/lib/domain/site-settings";
import { cachePublicRead } from "@/lib/data/public/cache";

export type PublicCollection = "clubs" | "events" | "notices" | "achievements" | "gallery";

export type PublicSummary = {
  key: string;
  title: string;
  detail: string;
  meta: string;
  isSample: boolean;
  href?: string;
  photo?: { src: string; alt: string };
};

export type CollectionResult = CollectionState<PublicSummary>;

export type PublicSiteProfile = {
  associationName: string | null;
  homeHeroTitle: string | null;
  homeHeroDescription: string | null;
  about: string | null;
  founderName: string | null;
  founderRole: string | null;
  founderVision: string | null;
  mission: string | null;
  history: string | null;
  affiliationWording: string | null;
  privacyText: string | null;
  publicContact: string | null;
  whatsapp: string | null;
  phoneNumbers: string[];
  directionsUrl: string | null;
  email: string | null;
  address: string | null;
  privacyContact: string | null;
  privacyVersion: string | null;
  socialLinks: { website: string | null; facebook: string | null; instagram: string | null; youtube: string | null };
  logoAssetId: string | null;
};

const approvedAssociationContactDefaults = {
  phoneNumbers: ["+917870989487"],
  email: "rdta2001@gmail.com",
  socialLinks: {
    website: null,
    facebook: "https://www.facebook.com/2347475142242492",
    instagram: "https://www.instagram.com/rdta_official/",
    youtube: "https://www.youtube.com/@rdta",
  },
} satisfies Pick<PublicSiteProfile, "phoneNumbers" | "email" | "socialLinks">;

export type ProfileResult =
  | { status: "available"; profile: PublicSiteProfile | null }
  | { status: "unavailable"; profile: PublicSiteProfile };

function fallbackPublicProfile(): PublicSiteProfile {
  return {
    associationName: null,
    homeHeroTitle: null,
    homeHeroDescription: null,
    about: null,
    founderName: null,
    founderRole: null,
    founderVision: null,
    mission: null,
    history: null,
    affiliationWording: null,
    privacyText: null,
    publicContact: null,
    whatsapp: null,
    directionsUrl: null,
    address: null,
    privacyContact: null,
    privacyVersion: null,
    logoAssetId: null,
    ...approvedAssociationContactDefaults,
  };
}

function text(value: unknown, max = 2000): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, max) : null;
}

function markedAsSample(...values: (string | null)[]) {
  return values.some((value) => value && /\b(sample|synthetic|fixture|local test data)\b/i.test(value));
}

function available(items: PublicSummary[]): CollectionResult {
  return classifyCollection(items, null);
}

function unavailable(): CollectionResult {
  return classifyCollection<PublicSummary>(null, true);
}

async function getClubs(): Promise<CollectionResult> {
  const result = await getPublicClubDirectory({ query: "", locality: "", page: 1, pageSize: 3 });
  if (result.status === "unavailable") return unavailable();
  const items = result.items.map((club) => ({
    key: club.slug,
    title: club.name,
    detail: club.description ?? club.address,
    meta: club.locality,
    isSample: club.isSample,
    href: `/clubs/${club.slug}`,
  }));
  return available(items);
}

async function getEvents(): Promise<CollectionResult> {
  const result = await getPublicEventList("upcoming", 1, 2);
  if (result.status === "unavailable") return unavailable();
  const items = result.items.map((row) => ({ key: row.slug, title: row.title, detail: row.summary,
    meta: [eventStateLabel(row, result.now), row.date_mode === "timed" ? formatAssociationDate(row.starts_at, true) : formatAssociationDate(row.start_on)].filter(Boolean).join(" · "),
    isSample: markedAsSample(row.title, row.summary), href: `/events/${row.slug}` }));
  return available(items);
}

async function getNotices(): Promise<CollectionResult> {
  const result = await getPublicNoticeList("current", 1, 2);
  if (result.status === "unavailable") return unavailable();
  const items = result.items.map((row) => ({ key: row.slug, title: row.title, detail: row.category,
    meta: formatAssociationDate(row.issued_on) ?? "", isSample: markedAsSample(row.title, row.category), href: `/notices/${row.slug}` }));
  return available(items);
}

type AchievementRow = {
  slug: unknown; title: unknown; event_name: unknown; event_date: unknown;
  event_year: unknown; date_precision: unknown; category: unknown; result: unknown;
  subject_type: unknown; approved_subject_name: unknown;
};

async function getAchievements(): Promise<CollectionResult> {
  const result = await safeConvexQuery((client) => client.query(api.public.achievements, { page: 1, pageSize: 24 }));
  if (!result || !Array.isArray(result.items)) return unavailable();
  const data = result.items;

  const items = (data as unknown as AchievementRow[]).flatMap((row) => {
    const title = text(row.title, 180);
    const slug = text(row.slug, 100);
    const eventName = text(row.event_name, 180);
    const category = text(row.category, 120);
    const result = text(row.result, 500);
    const approvedName = row.subject_type === "individual" ? text(row.approved_subject_name, 160) : null;
    const date = row.date_precision === "year_only"
      ? (typeof row.event_year === "number" ? String(row.event_year) : text(row.event_year, 4))
      : formatAssociationDate(text(row.event_date, 20));
    if (!title || !slug || !eventName || !category || !result) return [];
    const detail = [approvedName, eventName, category, result].filter(Boolean).join(" · ");
    return [{ key: slug, title, detail, meta: date ?? "", isSample: markedAsSample(title, eventName, category, result), href: `/achievements/${slug}` }];
  });
  return available(items);
}

const GALLERY_PAGE_SIZE = 24;

export const getPublicGallery = cachePublicRead("public-gallery-v1", async (page: number): Promise<CollectionResult & { hasNext: boolean }> => {
  const result = await safeConvexQuery((client) => client.query(api.public.gallery, { page, pageSize: GALLERY_PAGE_SIZE }));
  if (!result || !Array.isArray(result.items)) return { ...unavailable(), hasNext: false };
  const { items: data, hasNext } = result;

  const items = data.slice(0, GALLERY_PAGE_SIZE).flatMap((row) => {
    const title = text(row.title, 180);
    const slug = text(row.slug, 100);
    const caption = text(row.caption, 320);
    const category = text(row.category, 40);
    const date = text(row.image_date, 20);
    if (!title || !slug) return [];
    const alt = row.is_decorative ? "" : text(row.alt_text, 500);
    const isSample = markedAsSample(title, caption);
    return [{
      key: slug,
      title,
      detail: caption ?? "",
      meta: [category, formatAssociationDate(date)].filter(Boolean).join(" · "),
      isSample,
      photo: alt !== null && !isSample ? { src: `/media/${row.id}/medium`, alt } : undefined,
    }];
  });
  return { ...available(items), hasNext };
}, 30);

export const getPublicCollection = cachePublicRead("public-collection-v2", async (collection: PublicCollection): Promise<CollectionResult> => {
  switch (collection) {
    case "clubs": return getClubs();
    case "events": return getEvents();
    case "notices": return getNotices();
    case "achievements": return getAchievements();
    case "gallery": return getPublicGallery(1);
  }
}, 30);

export const getPublicSiteProfile = cachePublicRead("public-site-profile-v2", async (): Promise<ProfileResult> => {
  const data = await safeConvexQuery((client) => client.query(api.public.siteProfile, {}));
  if (data === undefined) return { status: "unavailable", profile: fallbackPublicProfile() };
  if (!data) return { status: "available", profile: fallbackPublicProfile() };

  const content = SiteContentSchema.safeParse(data);
  if (!content.success) return { status: "unavailable", profile: fallbackPublicProfile() };
  const { phone_e164: primaryPhone, public_phone_numbers: additionalPhones } = content.data;
  const configuredPhoneNumbers = [...new Set(primaryPhone ? [primaryPhone, ...additionalPhones] : additionalPhones)];
  const phoneNumbers = configuredPhoneNumbers.length ? configuredPhoneNumbers : approvedAssociationContactDefaults.phoneNumbers;
  return {
    status: "available",
    profile: {
      associationName: text(content.data.association_name, 180),
      homeHeroTitle: text(content.data.home_hero_title, 100),
      homeHeroDescription: text(content.data.home_hero_description, 360),
      about: text(content.data.about, 6000),
      founderName: text(content.data.founder_name, 160),
      founderRole: text(content.data.founder_role, 160),
      founderVision: text(content.data.founder_vision, 1600),
      mission: text(content.data.mission, 3000),
      history: text(content.data.history, 6000),
      affiliationWording: text(content.data.affiliation_wording, 2000),
      privacyText: text(content.data.privacy_text, 12000),
      publicContact: text(content.data.public_contact, 240),
      whatsapp: text(content.data.whatsapp_e164, 20),
      phoneNumbers,
      directionsUrl: content.data.directions_url,
      email: text(content.data.public_email, 254) ?? approvedAssociationContactDefaults.email,
      address: text(content.data.public_address, 500),
      privacyContact: text(content.data.privacy_contact, 254),
      privacyVersion: text(content.data.privacy_version, 40),
      socialLinks: {
        ...content.data.social_links,
        facebook: content.data.social_links.facebook ?? approvedAssociationContactDefaults.socialLinks.facebook,
        instagram: content.data.social_links.instagram ?? approvedAssociationContactDefaults.socialLinks.instagram,
        youtube: content.data.social_links.youtube ?? approvedAssociationContactDefaults.socialLinks.youtube,
      },
      logoAssetId: content.data.brand_references.logo_asset_id,
    },
  };
}, 30);
