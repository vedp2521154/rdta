/* eslint-disable @typescript-eslint/no-explicit-any -- sourceRows is a schemaless migration snapshot. Every public query below applies an explicit field allowlist. */
import { query } from "./_generated/server";
import { v } from "convex/values";

type Row = Record<string, any>;

async function sourceRows(ctx: any, table: string, max = 250): Promise<Row[]> {
  const docs = await ctx.db.query("sourceRows")
    .withIndex("by_source_table", (q: any) => q.eq("sourceTable", table))
    .take(max);
  return docs.map((doc: any) => doc.record as Row);
}

function publicSnapshot(row: Row, allowed: string[]): Row {
  return Object.fromEntries(allowed.filter((key) => row[key] !== undefined).map((key) => [key, row[key]]));
}

export const directory = query({
  args: { query: v.string(), locality: v.string(), page: v.number(), pageSize: v.number() },
  returns: v.any(),
  handler: async (ctx, args) => {
    const [clubs, localities] = await Promise.all([sourceRows(ctx, "clubs"), sourceRows(ctx, "localities")]);
    const localityById = new Map(localities.filter((row) => row.enabled).map((row) => [row.id, row]));
    const needle = args.query.trim().slice(0, 100).toLocaleLowerCase("en-US");
    const matches = clubs.filter((club) => {
      const locality = localityById.get(club.locality_id);
      return club.publication_state === "published" && !club.is_archived && club.club_state === "active" && locality
        && (!args.locality || locality.slug === args.locality)
        && (!needle || `${club.name} ${locality.label}`.toLocaleLowerCase("en-US").includes(needle));
    }).sort((a, b) => {
      const left = localityById.get(a.locality_id)!;
      const right = localityById.get(b.locality_id)!;
      return left.label.localeCompare(right.label, "en") || a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id);
    });
    const pageSize = Math.max(1, Math.min(24, Math.floor(args.pageSize) || 24));
    const page = Math.max(1, Math.floor(args.page) || 1);
    return {
      items: matches.slice((page - 1) * pageSize, page * pageSize).map((club) => ({
        slug: club.slug, name: club.name, locality: localityById.get(club.locality_id)!.label,
        address: club.address, description: club.description ?? null,
        phone_e164: club.phone_e164 ?? null, whatsapp_e164: club.whatsapp_e164 ?? null,
        email_public: club.email_public ?? null, directions_url: club.directions_url ?? null,
        schedule: club.schedule ?? null, eligibility_text: club.eligibility_text ?? null,
        last_verified_on: club.last_verified_on ?? null,
      })),
      totalCount: matches.length, page, pageSize,
      pageCount: Math.ceil(matches.length / pageSize),
    };
  },
});

export const enabledLocalities = query({
  args: {},
  returns: v.array(v.object({ slug: v.string(), label: v.string() })),
  handler: async (ctx) => (await sourceRows(ctx, "localities"))
    .filter((row) => row.enabled === true)
    .map((row) => ({ slug: row.slug, label: row.label }))
    .sort((a, b) => a.label.localeCompare(b.label, "en")),
});

export const clubDetail = query({
  args: { slug: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { slug }) => {
    const [clubs, localities] = await Promise.all([sourceRows(ctx, "clubs"), sourceRows(ctx, "localities")]);
    const club = clubs.find((row) => row.slug === slug && row.publication_state === "published" && !row.is_archived);
    if (!club) return null;
    const locality = localities.find((row) => row.id === club.locality_id && row.enabled);
    return { ...publicSnapshot(club, [
      "slug", "name", "address", "phone_e164", "whatsapp_e164", "email_public", "directions_url", "description",
      "joining_instructions", "schedule", "eligibility_text", "coach_summary", "cover_media_id", "club_state", "last_verified_on",
    ]), locality: locality?.label ?? null };
  },
});

const eventFields = ["id", "title", "slug", "summary", "body", "event_type", "date_mode", "starts_at", "ends_at", "start_on", "end_on", "timezone", "venue", "address", "directions_url", "eligibility_text", "public_contact", "event_state", "status_note", "registration_enabled", "registration_url", "registration_instructions", "registration_deadline_at", "cover_media_id", "is_archived", "publication_state", "updated_at"];
const noticeFields = ["id", "title", "slug", "category", "summary", "body", "issued_on", "official_links", "response_deadline_at", "visibility_expires_at", "is_archived", "updated_at"];

export const activity = query({
  args: { kind: v.union(v.literal("event"), v.literal("notice")), slug: v.optional(v.string()), group: v.optional(v.string()), view: v.optional(v.string()), page: v.optional(v.number()), pageSize: v.optional(v.number()) },
  returns: v.any(),
  handler: async (ctx, args) => {
    const isEvent = args.kind === "event";
    const all = (await sourceRows(ctx, isEvent ? "events" : "notices"))
      .filter((row) => row.publication_state === "published" && (!row.is_archived || !isEvent));
    if (args.slug) {
      const row = all.find((item) => item.slug === args.slug);
      return row ? publicSnapshot(row, isEvent ? eventFields : noticeFields) : null;
    }
    const now = Date.now();
    const visible = all.filter((row) => {
      if (isEvent) {
        const start = row.date_mode === "timed" ? Date.parse(row.starts_at) : Date.parse(`${row.start_on}T00:00:00+05:30`);
        const end = row.date_mode === "timed" ? (row.ends_at ? Date.parse(row.ends_at) : null) : Date.parse(`${row.end_on}T00:00:00+05:30`) + 86_400_000;
        if (args.group === "upcoming") return row.event_state === "scheduled" && start > now;
        if (args.group === "ongoing") return row.event_state === "scheduled" && start <= now && end !== null && end > now;
        if (args.group === "started") return row.event_state === "scheduled" && start <= now && end === null;
        if (args.group === "past") return row.event_state === "completed" || (row.event_state === "scheduled" && end !== null && end <= now);
        if (args.group === "cancelled") return row.event_state === "cancelled";
        if (args.group === "postponed") return row.event_state === "postponed";
        return true;
      }
      if (args.view === "archive") return row.is_archived || (row.visibility_expires_at && Date.parse(row.visibility_expires_at) < now);
      return !row.is_archived && (!row.visibility_expires_at || Date.parse(row.visibility_expires_at) >= now);
    });
    visible.sort((a, b) => {
      const left = isEvent ? Date.parse(a.date_mode === "timed" ? a.starts_at : `${a.start_on}T00:00:00+05:30`) : Date.parse(a.issued_on);
      const right = isEvent ? Date.parse(b.date_mode === "timed" ? b.starts_at : `${b.start_on}T00:00:00+05:30`) : Date.parse(b.issued_on);
      return isEvent && args.group !== "past" ? left - right : isEvent ? right - left : right - left;
    });
    const page = Math.max(1, Math.floor(args.page ?? 1));
    const pageSize = Math.max(1, Math.min(24, Math.floor(args.pageSize ?? 12)));
    return { items: visible.slice((page - 1) * pageSize, page * pageSize).map((row) => publicSnapshot(row, isEvent ? eventFields : noticeFields)), totalCount: visible.length, page, pageSize, asOf: new Date(now).toISOString() };
  },
});

const achievementFields = ["id", "title", "slug", "subject_type", "approved_subject_name", "event_name", "date_precision", "event_date", "event_year", "venue", "category", "result", "description", "media_id", "is_archived", "publication_state", "public_version", "updated_at"];

export const achievements = query({
  args: { slug: v.optional(v.string()), category: v.optional(v.string()), search: v.optional(v.string()), year: v.optional(v.number()), page: v.optional(v.number()), pageSize: v.optional(v.number()) },
  returns: v.any(),
  handler: async (ctx, args) => {
    const all = (await sourceRows(ctx, "achievements")).filter((row) => row.publication_state === "published" && !row.is_archived);
    if (args.slug) {
      const row = all.find((item) => item.slug === args.slug);
      return row ? publicSnapshot(row, achievementFields) : null;
    }
    const category = args.category?.trim();
    const search = args.search?.trim().toLocaleLowerCase("en");
    const year = Number.isInteger(args.year) ? args.year : undefined;
    const visible = all.filter((row) => !category || row.category === category)
      .filter((row) => year === undefined || Number(row.event_year ?? row.event_date?.slice(0, 4) ?? 0) === year)
      .filter((row) => !search || [row.title, row.approved_subject_name, row.event_name, row.category, row.result]
        .some((value) => typeof value === "string" && value.toLocaleLowerCase("en").includes(search)))
      .sort((a, b) => Number(b.event_year ?? b.event_date?.slice(0, 4) ?? 0) - Number(a.event_year ?? a.event_date?.slice(0, 4) ?? 0) || String(b.event_date ?? "").localeCompare(String(a.event_date ?? "")) || a.id.localeCompare(b.id));
    const page = Math.max(1, Math.floor(args.page ?? 1));
    const pageSize = Math.max(1, Math.min(24, Math.floor(args.pageSize ?? 12)));
    const years = [...new Set(all.map((row) => Number(row.event_year ?? row.event_date?.slice(0, 4) ?? 0)).filter((value) => Number.isInteger(value) && value > 0))].sort((a, b) => b - a);
    return { items: visible.slice((page - 1) * pageSize, page * pageSize).map((row) => publicSnapshot(row, achievementFields)), page, pageSize, totalCount: visible.length, categories: [...new Set(all.map((row) => row.category))].sort(), years };
  },
});

export const siteProfile = query({
  args: {},
  returns: v.union(v.null(), v.any()),
  handler: async (ctx) => {
    const row = (await sourceRows(ctx, "site_content")).find((item) => item.publication_state === "published" && !item.is_archived);
    return row?.content ?? null;
  },
});

export const sitemapEntries = query({
  args: {},
  returns: v.object({
    clubs: v.array(v.object({ slug: v.string(), updatedAt: v.optional(v.string()) })),
    events: v.array(v.object({ slug: v.string(), updatedAt: v.optional(v.string()) })),
    notices: v.array(v.object({ slug: v.string(), updatedAt: v.optional(v.string()) })),
    achievements: v.array(v.object({ slug: v.string(), updatedAt: v.optional(v.string()) })),
  }),
  handler: async (ctx) => {
    const [clubs, events, notices, achievements] = await Promise.all([
      sourceRows(ctx, "clubs"), sourceRows(ctx, "events"),
      sourceRows(ctx, "notices"), sourceRows(ctx, "achievements"),
    ]);
    const entries = (rows: Row[], includeArchived = false) => rows
      .filter((row) => row.publication_state === "published" && (includeArchived || !row.is_archived))
      .flatMap((row) => typeof row.slug === "string"
        ? [{ slug: row.slug, ...(typeof row.updated_at === "string" ? { updatedAt: row.updated_at } : {}) }]
        : [])
      .sort((a, b) => a.slug.localeCompare(b.slug, "en"));
    return {
      clubs: entries(clubs),
      events: entries(events, true),
      notices: entries(notices, true),
      achievements: entries(achievements),
    };
  },
});

export const gallery = query({
  args: { page: v.number(), pageSize: v.number() },
  returns: v.any(),
  handler: async (ctx, args) => {
    const rows = (await sourceRows(ctx, "media_assets"))
      .filter((row) => row.publication_state === "published" && !row.is_archived && row.gallery_hidden !== true && row.available_variants?.includes("medium"))
      .sort((a, b) => String(b.image_date ?? "").localeCompare(String(a.image_date ?? "")) || String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")) || a.id.localeCompare(b.id));
    const page = Math.max(1, Math.floor(args.page) || 1);
    const pageSize = Math.max(1, Math.min(24, Math.floor(args.pageSize) || 24));
    return { items: rows.slice((page - 1) * pageSize, page * pageSize).map((row) => publicSnapshot(row, ["id", "slug", "title", "caption", "alt_text", "is_decorative", "category", "image_date"])), hasNext: rows.length > page * pageSize };
  },
});

export const photo = query({
  args: { id: v.string(), variant: v.union(v.literal("small"), v.literal("medium")), category: v.optional(v.string()) },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, args) => {
    const row = (await sourceRows(ctx, "media_assets")).find((item) => item.id === args.id && item.publication_state === "published" && !item.is_archived && Array.isArray(item.available_variants) && item.available_variants.includes(args.variant) && (!args.category || item.category === args.category));
    if (!row || (!row.is_decorative && !row.alt_text?.trim())) return null;
    return { id: row.id, title: row.title, alt_text: row.is_decorative ? "" : row.alt_text, is_decorative: row.is_decorative, caption: row.caption };
  },
});

export const mediaUrl = query({
  args: { id: v.string(), variant: v.union(v.literal("small"), v.literal("medium"), v.literal("large")) },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, { id, variant }) => {
    const asset = (await sourceRows(ctx, "media_assets")).find((row) => row.id === id && row.publication_state === "published" && !row.is_archived && row.available_variants?.includes(variant));
    if (!asset) return null;
    const binding = (await sourceRows(ctx, "publication_bindings")).find((row) => row.asset_id === id && row.public_version === asset.public_version);
    const path = binding
      ? `${id}/processed/${binding.processing_id}/${variant}.webp`
      : `${id}/versions/${asset.public_version}/${variant}.webp`;
    const object = (await sourceRows(ctx, "media_objects")).find((row) => row.asset_id === id && row.object_path === path && row.object_kind === "derivative" && row.processing_state === "ready");
    if (binding && object?.content_sha256 !== binding.variant_hashes?.[variant]) return null;
    if (!object) return null;
    const copy = await ctx.db.query("storageCopies").withIndex("by_source_bucket_and_name", (q: any) => q.eq("sourceBucket", "rdta-media").eq("sourceName", path)).unique();
    return copy ? await ctx.storage.getUrl(copy.storageId) : null;
  },
});
