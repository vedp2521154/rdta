import "server-only";

import { CLUB_DIRECTORY_PAGE_SIZE, clubContactActions, isClubVerificationOverdue } from "@/lib/domain/clubs";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { cachePublicRead } from "@/lib/data/public/cache";

export type ClubLocalityOption = { slug: string; label: string };

export type PublicClubCard = {
  slug: string;
  name: string;
  locality: string;
  address: string;
  description: string | null;
  isSample: boolean;
};

export type ClubDirectoryResult =
  | {
      status: "available";
      items: PublicClubCard[];
      totalCount: number;
      page: number;
      pageSize: number;
      pageCount: number;
    }
  | { status: "unavailable" };

export type PublicClubDetail = {
  slug: string;
  name: string;
  locality: string | null;
  address: string;
  phoneE164: string | null;
  whatsappE164: string | null;
  email: string | null;
  directionsUrl: string | null;
  description: string | null;
  joiningInstructions: string | null;
  schedule: unknown;
  eligibility: string | null;
  coachSummary: string | null;
  coverMediaId: string | null;
  state: "active" | "inactive";
  lastVerifiedOn: string;
  verificationOverdue: boolean;
  contacts: ReturnType<typeof clubContactActions>;
  associationContact: string | null;
};

export type ClubDetailResult =
  | { status: "found"; club: PublicClubDetail }
  | { status: "missing" }
  | { status: "unavailable" };

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function positiveInteger(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

function looksLikeSample(...parts: (string | null)[]): boolean {
  return parts.some((part) => part && /\b(sample|synthetic|fixture|local test data)\b/i.test(part));
}

export const getEnabledClubLocalities = cachePublicRead("public-enabled-club-localities-v1", async (): Promise<
  { status: "available"; localities: ClubLocalityOption[] } | { status: "unavailable" }
> => {
  const client = getSupabasePublicClient();
  if (!client) return { status: "unavailable" };
  try {
    const { data, error } = await client
      .from("localities")
      .select("label,slug")
      .eq("enabled", true)
      .order("label", { ascending: true });
    if (error || !data) return { status: "unavailable" };
    const localities = data.flatMap((row) => {
      const label = cleanText(row.label, 120);
      const slug = cleanText(row.slug, 100);
      return label && slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? [{ label, slug }] : [];
    });
    return { status: "available", localities };
  } catch {
    return { status: "unavailable" };
  }
}, 60);

async function loadPublicClubDirectory(options: {
  query: string;
  locality: string;
  page: number;
  pageSize?: number;
}): Promise<ClubDirectoryResult> {
  const client = getSupabasePublicClient();
  if (!client) return { status: "unavailable" };
  const pageSize = Math.max(1, Math.min(options.pageSize ?? CLUB_DIRECTORY_PAGE_SIZE, CLUB_DIRECTORY_PAGE_SIZE));
  try {
    const { data, error } = await client.rpc("search_public_clubs", {
      p_query: options.query,
      p_locality_slug: options.locality || undefined,
      p_page: options.page,
      p_page_size: pageSize,
    });
    if (error) return { status: "unavailable" };
    const result = record(data);
    const rawItems = result?.items;
    if (!result || !Array.isArray(rawItems)) return { status: "unavailable" };

    const items = rawItems.flatMap((value) => {
      const row = record(value);
      if (!row) return [];
      const slug = cleanText(row.slug, 100);
      const name = cleanText(row.name, 160);
      const locality = cleanText(row.locality, 120);
      const address = cleanText(row.address, 500);
      const description = cleanText(row.description, 320);
      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !name || !locality || !address) return [];
      return [{
        slug,
        name,
        locality,
        address,
        description,
        isSample: looksLikeSample(name, locality, address, description),
      }];
    });

    return {
      status: "available",
      items,
      totalCount: positiveInteger(result.totalCount, items.length),
      page: positiveInteger(result.page, options.page),
      pageSize: positiveInteger(result.pageSize, pageSize) || pageSize,
      pageCount: positiveInteger(result.pageCount, items.length ? 1 : 0),
    };
  } catch {
    return { status: "unavailable" };
  }
}

const cachedPublicClubDirectory = cachePublicRead("public-club-directory-v1", loadPublicClubDirectory, 30);

export async function getPublicClubDirectory(options: {
  query: string;
  locality: string;
  page: number;
  pageSize?: number;
}): Promise<ClubDirectoryResult> {
  // Do not persist visitor-entered search text in the server data cache.
  return options.query.trim() ? loadPublicClubDirectory(options) : cachedPublicClubDirectory(options);
}

export const getPublicClubDetail = cachePublicRead("public-club-detail-v2", async (slug: string, now: Date = new Date()): Promise<ClubDetailResult> => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return { status: "missing" };
  const client = getSupabasePublicClient();
  if (!client) return { status: "unavailable" };

  try {
    const { data, error } = await client
      .from("clubs")
      .select("slug,name,locality_id,address,phone_e164,whatsapp_e164,email_public,directions_url,description,joining_instructions,schedule,eligibility_text,coach_summary,cover_media_id,club_state,last_verified_on")
      .eq("slug", slug)
      .eq("publication_state", "published")
      .maybeSingle();
    if (error) return { status: "unavailable" };
    if (!data) return { status: "missing" };

    const [localityResult, profileResult] = await Promise.all([
      client.from("localities").select("label").eq("id", data.locality_id).eq("enabled", true).maybeSingle(),
      getPublicSiteProfile(),
    ]);
    if (localityResult.error) return { status: "unavailable" };
    const localityData = localityResult.data;
    const profile = profileResult.status === "available" ? profileResult.profile : null;
    const associationContact = profile?.publicContact
      ?? profile?.phoneNumbers[0]
      ?? profile?.email
      ?? null;
    const state = data.club_state === "inactive" ? "inactive" : "active";
    const clubInputs = {
      name: cleanText(data.name, 160) ?? "",
      phone_e164: data.phone_e164,
      whatsapp_e164: data.whatsapp_e164,
      email_public: data.email_public,
      directions_url: data.directions_url,
    };
    const lastVerifiedOn = cleanText(data.last_verified_on, 10) ?? "";

    return {
      status: "found",
      club: {
        slug,
        name: clubInputs.name,
        locality: cleanText(localityData?.label, 120),
        address: cleanText(data.address, 500) ?? "",
        phoneE164: cleanText(data.phone_e164, 20),
        whatsappE164: cleanText(data.whatsapp_e164, 20),
        email: cleanText(data.email_public, 254),
        directionsUrl: cleanText(data.directions_url, 2048),
        description: cleanText(data.description, 4000),
        joiningInstructions: cleanText(data.joining_instructions, 2000),
        schedule: data.schedule,
        eligibility: cleanText(data.eligibility_text, 1000),
        coachSummary: cleanText(data.coach_summary, 1000),
        coverMediaId: data.cover_media_id,
        state,
        lastVerifiedOn,
        verificationOverdue: isClubVerificationOverdue(lastVerifiedOn, now),
        contacts: clubContactActions(clubInputs),
        associationContact,
      },
    };
  } catch {
    return { status: "unavailable" };
  }
}, 30);
