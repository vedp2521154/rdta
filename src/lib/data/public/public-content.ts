import "server-only";

import { classifyCollection, formatAssociationDate, type CollectionState } from "@/lib/data/public/collection-state";
import { getPublicClubDirectory } from "@/lib/data/public/clubs";
import { getPublicEventList, getPublicNoticeList } from "@/lib/data/public/activities";
import { eventStateLabel } from "@/lib/data/public/activities";
import { getSupabasePublicClient } from "@/lib/supabase/public";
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
};

export type CollectionResult = CollectionState<PublicSummary>;

export type PublicSiteProfile = {
  associationName: string | null;
  about: string | null;
  mission: string | null;
  history: string | null;
  affiliationWording: string | null;
  privacyText: string | null;
  publicContact: string | null;
  phone: string | null;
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

export type ProfileResult =
  | { status: "available"; profile: PublicSiteProfile | null }
  | { status: "unavailable" };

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
  const client = getSupabasePublicClient();
  if (!client) return unavailable();
  const { data, error } = await client
    .from("achievements")
    .select("slug,title,event_name,event_date,event_year,date_precision,category,result,subject_type,approved_subject_name")
    .eq("publication_state", "published")
    .eq("is_archived", false)
    .order("event_date", { ascending: false, nullsFirst: false })
    .limit(24);
  if (error || !data) return unavailable();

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

type GalleryRow = { slug: unknown; title: unknown; caption: unknown; category: unknown; image_date: unknown; available_variants: unknown };

async function getGallery(): Promise<CollectionResult> {
  const client = getSupabasePublicClient();
  if (!client) return unavailable();
  const { data, error } = await client
    .from("media_assets")
    .select("slug,title,caption,category,image_date,available_variants")
    .eq("publication_state", "published")
    .eq("is_archived", false)
    .contains("available_variants", ["medium"])
    .order("image_date", { ascending: false, nullsFirst: false })
    .limit(24);
  if (error || !data) return unavailable();

  const items = (data as unknown as GalleryRow[]).flatMap((row) => {
    const title = text(row.title, 180);
    const slug = text(row.slug, 100);
    const caption = text(row.caption, 320);
    const category = text(row.category, 40);
    const date = text(row.image_date, 20);
    if (!title || !slug) return [];
    return [{ key: slug, title, detail: caption ?? "Approved image", meta: [category, formatAssociationDate(date)].filter(Boolean).join(" · "), isSample: markedAsSample(title, caption) }];
  });
  return available(items);
}

export const getPublicCollection = cachePublicRead("public-collection-v1", async (collection: PublicCollection): Promise<CollectionResult> => {
  switch (collection) {
    case "clubs": return getClubs();
    case "events": return getEvents();
    case "notices": return getNotices();
    case "achievements": return getAchievements();
    case "gallery": return getGallery();
  }
}, 30);

export const getPublicSiteProfile = cachePublicRead("public-site-profile-v1", async (): Promise<ProfileResult> => {
  const client = getSupabasePublicClient();
  if (!client) return { status: "unavailable" };
  const { data, error } = await client
    .from("site_content")
    .select("content")
    .eq("publication_state", "published")
    .eq("is_archived", false)
    .maybeSingle();
  if (error) return { status: "unavailable" };
  if (!data) return { status: "available", profile: null };

  const content = SiteContentSchema.safeParse((data as unknown as { content?: unknown }).content);
  if (!content.success) return { status: "unavailable" };
  return {
    status: "available",
    profile: {
      associationName: text(content.data.association_name, 180),
      about: text(content.data.about, 6000),
      mission: text(content.data.mission, 3000),
      history: text(content.data.history, 6000),
      affiliationWording: text(content.data.affiliation_wording, 2000),
      privacyText: text(content.data.privacy_text, 12000),
      publicContact: text(content.data.public_contact, 240),
      phone: text(content.data.phone_e164, 20),
      whatsapp: text(content.data.whatsapp_e164, 20),
      phoneNumbers: content.data.public_phone_numbers,
      directionsUrl: content.data.directions_url,
      email: text(content.data.public_email, 254),
      address: text(content.data.public_address, 500),
      privacyContact: text(content.data.privacy_contact, 254),
      privacyVersion: text(content.data.privacy_version, 40),
      socialLinks: content.data.social_links,
      logoAssetId: content.data.brand_references.logo_asset_id,
    },
  };
}, 30);
