/* eslint-disable @typescript-eslint/no-explicit-any -- sourceRows is a bounded migration snapshot. */
import { query } from "./_generated/server";
import { v } from "convex/values";
import { requireStaffCapability } from "./staff";

type Row = Record<string, any>;

async function rows(ctx: any, table: string): Promise<Row[]> {
  return (await ctx.db.query("sourceRows")
    .withIndex("by_source_table", (q: any) => q.eq("sourceTable", table))
    .take(1000)).map((entry: any) => entry.record as Row);
}

async function rowById(ctx: any, table: string, id: string): Promise<Row | null> {
  const entry = await ctx.db.query("sourceRows")
    .withIndex("by_source_table_and_id", (q: any) => q.eq("sourceTable", table).eq("sourceId", id))
    .unique();
  return entry?.record as Row | undefined ?? null;
}

function currentApproval(revision: Row, evidence: Row[]) {
  return evidence.some((item) => item.revision_id === revision.id
    && item.evidence_scope === "verification"
    && item.permission_status === "approved"
    && item.approved_revision_version === revision.revision_version
    && typeof item.approved_payload_hash === "string");
}

function timestamp(value: unknown): string {
  return typeof value === "string" ? value : new Date(0).toISOString();
}

function isOverdue(date: unknown, now: number): boolean {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const verifiedAt = Date.parse(`${date}T00:00:00+05:30`);
  return Number.isFinite(verifiedAt) && verifiedAt < now - 90 * 86_400_000;
}

export const dashboardSummary = query({
  args: { now: v.number() },
  returns: v.object({ submitted_revisions: v.number(), verification_overdue: v.number(), unpublished_or_inactive: v.number() }),
  handler: async (ctx, { now }) => {
    await requireStaffCapability(ctx, "dashboard:access");
    const [entities, clubs, revisions] = await Promise.all([
      rows(ctx, "content_entities"), rows(ctx, "clubs"), rows(ctx, "content_revisions"),
    ]);
    const clubById = new Map(clubs.map((row) => [row.id, row]));
    const clubEntities = entities.filter((entity) => entity.content_kind === "club");
    const entityIds = new Set(clubEntities.map((entity) => entity.id));
    const submittedRevisions = revisions.filter((revision) => entityIds.has(revision.entity_id) && revision.revision_state === "submitted").length;
    const overdue = clubEntities.filter((entity) => {
      const club = clubById.get(entity.id);
      return club?.publication_state === "published" && club.club_state === "active" && !club.is_archived && isOverdue(club.last_verified_on, now);
    }).length;
    const unpublishedOrInactive = clubEntities.filter((entity) => {
      const club = clubById.get(entity.id);
      return !club || club.publication_state !== "published" || club.club_state === "inactive" || club.is_archived === true;
    }).length;
    return { submitted_revisions: submittedRevisions, verification_overdue: overdue, unpublished_or_inactive: unpublishedOrInactive };
  },
});

export const listAdminClubs = query({
  args: { search: v.string(), page: v.number(), pageSize: v.number(), now: v.number() },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireStaffCapability(ctx, "content:draft");
    const [entities, clubs, localities, revisions] = await Promise.all([
      rows(ctx, "content_entities"), rows(ctx, "clubs"), rows(ctx, "localities"), rows(ctx, "content_revisions"),
    ]);
    const clubById = new Map(clubs.map((row) => [row.id, row]));
    const localityById = new Map(localities.map((row) => [row.id, row]));
    const search = args.search.trim().slice(0, 100).toLocaleLowerCase("en-US");
    const page = Math.max(1, Math.min(100_000, Math.floor(args.page) || 1));
    const pageSize = Math.max(1, Math.min(50, Math.floor(args.pageSize) || 20));
    const items = entities.filter((entity) => entity.content_kind === "club").map((entity) => {
      const club = clubById.get(entity.id);
      const openRevision = revisions.filter((revision) => revision.entity_id === entity.id && ["draft", "submitted", "rejected"].includes(revision.revision_state))
        .sort((a, b) => timestamp(b.created_at).localeCompare(timestamp(a.created_at)))[0];
      const payload = openRevision?.payload ?? {};
      const localityId = club?.locality_id ?? payload.locality_id;
      const locality = localityById.get(localityId);
      const name = club?.name ?? payload.name ?? "Untitled club";
      return {
        entity_id: entity.id,
        name,
        locality: locality?.label ?? null,
        slug: club?.slug ?? null,
        public_version: entity.current_public_version ?? 0,
        publication_state: club?.publication_state ?? "unpublished",
        club_state: club?.club_state ?? payload.club_state ?? null,
        is_archived: club?.is_archived ?? false,
        open_revision_id: openRevision?.id ?? null,
        open_revision_state: openRevision?.revision_state ?? null,
        last_verified_on: club?.last_verified_on ?? payload.last_verified_on ?? null,
        verification_overdue: isOverdue(club?.last_verified_on ?? payload.last_verified_on, args.now),
        updated_at: timestamp(openRevision?.updated_at ?? club?.updated_at ?? entity.updated_at),
      };
    }).filter((club) => !search || `${club.name} ${club.locality ?? ""}`.toLocaleLowerCase("en-US").includes(search))
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "en") || String(a.entity_id).localeCompare(String(b.entity_id), "en"));
    return { items: items.slice((page - 1) * pageSize, page * pageSize), totalCount: items.length, page, pageSize };
  },
});

export const listAdminLocalities = query({
  args: { search: v.string(), page: v.number(), pageSize: v.number() },
  returns: v.any(),
  handler: async (ctx, args) => {
    await requireStaffCapability(ctx, "settings:manage");
    const [localities, clubs] = await Promise.all([rows(ctx, "localities"), rows(ctx, "clubs")]);
    const search = args.search.trim().slice(0, 100).toLocaleLowerCase("en-US");
    const matches = localities.filter((locality) => !search || String(locality.label).toLocaleLowerCase("en-US").includes(search))
      .sort((a, b) => String(a.label).localeCompare(String(b.label), "en") || String(a.id).localeCompare(String(b.id), "en"));
    const page = Math.max(1, Math.min(100_000, Math.floor(args.page) || 1));
    const pageSize = Math.max(1, Math.min(50, Math.floor(args.pageSize) || 30));
    return {
      items: matches.slice((page - 1) * pageSize, page * pageSize).map((locality) => ({
        id: locality.id,
        label: locality.label,
        slug: locality.slug,
        enabled: locality.enabled,
        updated_at: timestamp(locality.updated_at),
        club_count: clubs.filter((club) => club.locality_id === locality.id).length,
      })),
      totalCount: matches.length, page, pageSize,
    };
  },
});

export const siteSettingsState = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "settings:manage");
    const [entities, liveRows, revisions] = await Promise.all([
      rows(ctx, "content_entities"), rows(ctx, "site_content"), rows(ctx, "content_revisions"),
    ]);
    const entity = entities.find((row) => row.content_kind === "site_content");
    if (!entity) return { entity_id: null, public_version: 0, live_content: null, revision: null };
    const live = liveRows.find((row) => row.id === entity.id && row.publication_state === "published" && !row.is_archived);
    const revision = revisions.filter((row) => row.entity_id === entity.id && row.content_kind === "site_content" && ["draft", "submitted"].includes(row.revision_state))
      .sort((a, b) => timestamp(b.created_at).localeCompare(timestamp(a.created_at)))[0];
    return {
      entity_id: entity.id,
      public_version: entity.current_public_version,
      live_content: live?.content ?? null,
      revision: revision ? {
        id: revision.id,
        revision_number: revision.revision_number,
        revision_version: revision.revision_version,
        base_public_version: revision.base_public_version,
        state: revision.revision_state,
        content: revision.payload?.content ?? null,
        updated_at: revision.updated_at,
      } : null,
    };
  },
});

export const approvedBrandAssets = query({
  args: { category: v.optional(v.string()) },
  returns: v.array(v.object({ id: v.string(), title: v.string(), category: v.string() })),
  handler: async (ctx, { category }) => {
    await requireStaffCapability(ctx, "settings:manage");
    return (await rows(ctx, "media_assets"))
      .filter((asset) => asset.publication_state === "published" && !asset.is_archived
        && Array.isArray(asset.available_variants) && asset.available_variants.includes("small")
        && (!category || asset.category === category))
      .sort((a, b) => String(a.title).localeCompare(String(b.title), "en") || String(a.id).localeCompare(String(b.id), "en"))
      .slice(0, 100)
      .flatMap((asset) => typeof asset.id === "string" && typeof asset.title === "string" && typeof asset.category === "string"
        ? [{ id: asset.id, title: asset.title, category: asset.category }]
        : []);
  },
});

export const listClubRevisions = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:draft");
    const [entities, revisions, evidence] = await Promise.all([
      rows(ctx, "content_entities"), rows(ctx, "content_revisions"), rows(ctx, "content_evidence"),
    ]);
    const entityById = new Map(entities.map((entity) => [entity.id, entity]));
    return revisions.filter((revision) => revision.content_kind === "club" && entityById.has(revision.entity_id))
      .sort((a, b) => timestamp(b.created_at).localeCompare(timestamp(a.created_at)))
      .map((revision) => {
        const entity = entityById.get(revision.entity_id)!;
        return {
          id: revision.id, entity_id: revision.entity_id, revision_number: revision.revision_number,
          revision_version: revision.revision_version, state: revision.revision_state,
          name: revision.payload?.name ?? null, slug: revision.payload?.slug ?? null,
          base_public_version: revision.base_public_version, current_public_version: entity.current_public_version,
          created_at: timestamp(revision.created_at), updated_at: timestamp(revision.updated_at),
          submitted_at: revision.submitted_at ?? null,
          rejection_reason: revision.revision_state === "rejected" ? revision.rejection_reason ?? null : null,
          approval_state: currentApproval(revision, evidence),
        };
      });
  },
});

export const clubRevision = query({
  args: { revisionId: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { revisionId }) => {
    await requireStaffCapability(ctx, "content:draft");
    const revision = await rowById(ctx, "content_revisions", revisionId);
    if (!revision || revision.content_kind !== "club") return null;
    const [entity, localities, evidence] = await Promise.all([
      rowById(ctx, "content_entities", revision.entity_id), rows(ctx, "localities"), rows(ctx, "content_evidence"),
    ]);
    if (!entity) return null;
    const locality = localities.find((item) => item.id === revision.payload?.locality_id)?.label ?? null;
    const revisionEvidence = evidence.filter((item) => item.revision_id === revisionId);
    return {
      id: revision.id,
      entity_id: revision.entity_id,
      payload: revision.payload,
      fact_owner: entity.fact_owner ?? null,
      fact_owner_recorded: typeof entity.fact_owner === "string" && Boolean(entity.fact_owner.trim()),
      locality,
      revision_number: revision.revision_number,
      revision_version: revision.revision_version,
      state: revision.revision_state,
      base_public_version: revision.base_public_version,
      current_public_version: entity.current_public_version,
      created_at: timestamp(revision.created_at),
      updated_at: timestamp(revision.updated_at),
      submitted_at: revision.submitted_at ?? null,
      rejection_reason: revision.rejection_reason ?? null,
      approval_state: currentApproval(revision, revisionEvidence),
    };
  },
});

export const clubReview = query({
  args: { revisionId: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { revisionId }) => {
    await requireStaffCapability(ctx, "content:publish");
    const [revision, evidence] = await Promise.all([
      rowById(ctx, "content_revisions", revisionId), rows(ctx, "content_evidence"),
    ]);
    if (!revision || revision.content_kind !== "club") return null;
    const entity = await rowById(ctx, "content_entities", revision.entity_id);
    if (!entity) return null;
    const relatedEvidence = evidence.filter((item) => item.revision_id === revisionId)
      .sort((a, b) => Number(b.review_sequence ?? 0) - Number(a.review_sequence ?? 0));
    return {
      revision_id: revision.id, entity_id: revision.entity_id,
      revision_version: revision.revision_version, state: revision.revision_state,
      fact_owner: entity.fact_owner ?? null,
      evidence: relatedEvidence.map((item) => ({
        kind: item.evidence_kind, scope: item.evidence_scope, summary: item.source_summary,
        reference: item.evidence_reference ?? null, status: item.permission_status ?? null,
        notes: item.review_notes ?? null, approved_at: item.approved_at ?? null,
        matches_current_revision: item.permission_status === "approved"
          && item.approved_revision_version === revision.revision_version
          && typeof item.approved_payload_hash === "string",
      })),
    };
  },
});

export const enabledAdminLocalities = query({
  args: {},
  returns: v.array(v.object({ id: v.string(), label: v.string() })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:draft");
    return (await rows(ctx, "localities")).filter((item) => item.enabled === true)
      .sort((a, b) => String(a.label).localeCompare(String(b.label), "en"))
      .flatMap((item) => typeof item.id === "string" && typeof item.label === "string" ? [{ id: item.id, label: item.label }] : []);
  },
});

export const approvedClubMedia = query({
  args: {},
  returns: v.array(v.object({ id: v.string(), title: v.string(), category: v.string() })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:draft");
    return (await rows(ctx, "media_assets"))
      .filter((asset) => asset.publication_state === "published" && !asset.is_archived
        && Array.isArray(asset.available_variants) && asset.available_variants.includes("medium"))
      .sort((a, b) => String(a.title).localeCompare(String(b.title), "en") || String(a.id).localeCompare(String(b.id), "en"))
      .slice(0, 100)
      .flatMap((asset) => typeof asset.id === "string" && typeof asset.title === "string" && typeof asset.category === "string"
        ? [{ id: asset.id, title: asset.title, category: asset.category }]
        : []);
  },
});

export const publishedClubChoices = query({
  args: {},
  returns: v.array(v.object({ id: v.string(), name: v.string(), slug: v.string(), public_version: v.number() })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:draft");
    return (await rows(ctx, "clubs"))
      .filter((club) => club.publication_state === "published" && !club.is_archived)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "en"))
      .flatMap((club) => typeof club.id === "string" && typeof club.name === "string" && typeof club.slug === "string" && typeof club.public_version === "number"
        ? [{ id: club.id, name: club.name, slug: club.slug, public_version: club.public_version }]
        : []);
  },
});

export const publishedClub = query({
  args: { id: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { id }) => {
    await requireStaffCapability(ctx, "content:draft");
    const club = await rowById(ctx, "clubs", id);
    if (!club || club.publication_state !== "published") return null;
    const locality = await rowById(ctx, "localities", club.locality_id);
    if (!locality) return null;
    const { public_version: publicVersion, ...fields } = Object.fromEntries(Object.entries(club).filter(([key]) => key !== "id"));
    return { id, public_version: publicVersion, locality: locality.label, payload: { kind: "club", schema_version: 1, ...fields } };
  },
});

export const publishedClubsForAdmin = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:publish");
    return (await rows(ctx, "clubs"))
      .filter((club) => club.publication_state === "published")
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "en"))
      .map((club) => ({ id: club.id, name: club.name, slug: club.slug, public_version: club.public_version, publication_state: club.publication_state, is_archived: club.is_archived, club_state: club.club_state }));
  },
});

export const listActivityRevisions = query({
  args: { kind: v.union(v.literal("event"), v.literal("notice")) },
  returns: v.array(v.any()),
  handler: async (ctx, { kind }) => {
    await requireStaffCapability(ctx, "content:draft");
    const [entities, revisions] = await Promise.all([rows(ctx, "content_entities"), rows(ctx, "content_revisions")]);
    const entityById = new Map(entities.map((entity) => [entity.id, entity]));
    return revisions.filter((revision) => revision.content_kind === kind && entityById.has(revision.entity_id))
      .sort((a, b) => timestamp(b.created_at).localeCompare(timestamp(a.created_at)))
      .map((revision) => ({
        id: revision.id, entity_id: revision.entity_id, revision_number: revision.revision_number,
        revision_version: revision.revision_version, state: revision.revision_state,
        title: revision.payload?.title ?? null, slug: revision.payload?.slug ?? null,
        base_public_version: revision.base_public_version,
        current_public_version: entityById.get(revision.entity_id)?.current_public_version ?? 0,
        created_at: timestamp(revision.created_at), updated_at: timestamp(revision.updated_at),
        submitted_at: revision.submitted_at ?? null,
        rejection_reason: revision.revision_state === "rejected" ? revision.rejection_reason ?? null : null,
      }));
  },
});

export const activityRevision = query({
  args: { kind: v.union(v.literal("event"), v.literal("notice")), revisionId: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { kind, revisionId }) => {
    await requireStaffCapability(ctx, "content:draft");
    const revision = await rowById(ctx, "content_revisions", revisionId);
    if (!revision || revision.content_kind !== kind) return null;
    const [entity, published] = await Promise.all([
      rowById(ctx, "content_entities", revision.entity_id),
      rowById(ctx, kind === "event" ? "events" : "notices", revision.entity_id),
    ]);
    return {
      id: revision.id, entity_id: revision.entity_id, revision_number: revision.revision_number,
      revision_version: revision.revision_version, state: revision.revision_state,
      title: revision.payload?.title ?? null, slug: revision.payload?.slug ?? null,
      base_public_version: revision.base_public_version, current_public_version: entity?.current_public_version ?? 0,
      created_at: timestamp(revision.created_at), updated_at: timestamp(revision.updated_at),
      submitted_at: revision.submitted_at ?? null, rejection_reason: revision.rejection_reason ?? null,
      payload: revision.payload,
      publication_state: published?.publication_state ?? null,
      is_archived: published?.is_archived ?? null,
    };
  },
});

export const approvedActivityMedia = query({
  args: {},
  returns: v.array(v.object({ id: v.string(), title: v.string(), category: v.string() })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:draft");
    return (await rows(ctx, "media_assets"))
      .filter((asset) => asset.publication_state === "published" && !asset.is_archived
        && Array.isArray(asset.available_variants) && asset.available_variants.includes("medium"))
      .sort((a, b) => String(a.title).localeCompare(String(b.title), "en") || String(a.id).localeCompare(String(b.id), "en"))
      .slice(0, 100)
      .flatMap((asset) => typeof asset.id === "string" && typeof asset.title === "string" && typeof asset.category === "string"
        ? [{ id: asset.id, title: asset.title, category: asset.category }]
        : []);
  },
});

export const activityReview = query({
  args: { kind: v.union(v.literal("event"), v.literal("notice")), revisionId: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { kind, revisionId }) => {
    await requireStaffCapability(ctx, "content:publish");
    const revision = await rowById(ctx, "content_revisions", revisionId);
    if (!revision || revision.content_kind !== kind) return null;
    const evidence = (await rows(ctx, "content_evidence"))
      .filter((item) => item.revision_id === revisionId)
      .sort((a, b) => Number(b.review_sequence ?? 0) - Number(a.review_sequence ?? 0));
    return {
      revision_id: revision.id, entity_id: revision.entity_id,
      revision_version: revision.revision_version, state: revision.revision_state,
      evidence: evidence.map((item) => ({
        kind: item.evidence_kind, scope: item.evidence_scope ?? null, summary: item.source_summary,
        reference: item.evidence_reference ?? null, status: item.permission_status ?? null,
        approved_at: item.approved_at ?? null,
        matches_current_revision: item.permission_status === "approved"
          && item.approved_revision_version === revision.revision_version
          && typeof item.approved_payload_hash === "string",
      })),
    };
  },
});

export const publishedActivityForAdmin = query({
  args: { kind: v.union(v.literal("event"), v.literal("notice")), id: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { kind, id }) => {
    await requireStaffCapability(ctx, "content:draft");
    const published = await rowById(ctx, kind === "event" ? "events" : "notices", id);
    if (!published || published.publication_state !== "published") return null;
    const excluded = new Set(["id", "public_version", "publication_state", "is_archived", "published_at", "created_at", "updated_at"]);
    const payload = Object.fromEntries(Object.entries(published).filter(([key]) => !excluded.has(key)));
    return { publicVersion: published.public_version, payload: { kind, schema_version: 1, ...payload } };
  },
});

export const listAchievementRevisions = query({
  args: {},
  returns: v.array(v.any()),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:draft");
    const [entities, revisions] = await Promise.all([rows(ctx, "content_entities"), rows(ctx, "content_revisions")]);
    const entityById = new Map(entities.map((entity) => [entity.id, entity]));
    return revisions.filter((revision) => revision.content_kind === "achievement" && entityById.has(revision.entity_id))
      .sort((a, b) => timestamp(b.created_at).localeCompare(timestamp(a.created_at)))
      .map((revision) => ({
        id: revision.id, entity_id: revision.entity_id, revision_number: revision.revision_number,
        revision_version: revision.revision_version, state: revision.revision_state,
        title: revision.payload?.title ?? null, slug: revision.payload?.slug ?? null,
        base_public_version: revision.base_public_version,
        current_public_version: entityById.get(revision.entity_id)?.current_public_version ?? 0,
        created_at: timestamp(revision.created_at), updated_at: timestamp(revision.updated_at),
        submitted_at: revision.submitted_at ?? null,
        rejection_reason: revision.revision_state === "rejected" ? revision.rejection_reason ?? null : null,
      }));
  },
});

export const achievementRevision = query({
  args: { revisionId: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { revisionId }) => {
    await requireStaffCapability(ctx, "content:draft");
    const revision = await rowById(ctx, "content_revisions", revisionId);
    if (!revision || revision.content_kind !== "achievement") return null;
    const published = await rowById(ctx, "achievements", revision.entity_id);
    return {
      id: revision.id, entity_id: revision.entity_id, revision_number: revision.revision_number,
      revision_version: revision.revision_version, state: revision.revision_state,
      title: revision.payload?.title ?? null, slug: revision.payload?.slug ?? null,
      base_public_version: revision.base_public_version, current_public_version: revision.current_public_version ?? 0,
      created_at: timestamp(revision.created_at), updated_at: timestamp(revision.updated_at),
      submitted_at: revision.submitted_at ?? null, rejection_reason: revision.rejection_reason ?? null,
      payload: revision.payload,
      publication_state: published?.publication_state ?? null,
      is_archived: published?.is_archived ?? null,
    };
  },
});

export const achievementPhotos = query({
  args: {},
  returns: v.array(v.object({ id: v.string(), title: v.string() })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "content:draft");
    return (await rows(ctx, "media_assets"))
      .filter((asset) => asset.category === "achievement" && asset.publication_state === "published" && !asset.is_archived
        && Array.isArray(asset.available_variants) && asset.available_variants.includes("medium"))
      .sort((a, b) => String(a.title).localeCompare(String(b.title), "en") || String(a.id).localeCompare(String(b.id), "en"))
      .flatMap((asset) => typeof asset.id === "string" && typeof asset.title === "string" ? [{ id: asset.id, title: asset.title }] : []);
  },
});

export const achievementReview = query({
  args: { revisionId: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { revisionId }) => {
    await requireStaffCapability(ctx, "content:publish");
    const revision = await rowById(ctx, "content_revisions", revisionId);
    if (!revision || revision.content_kind !== "achievement") return null;
    const evidence = (await rows(ctx, "content_evidence"))
      .filter((item) => item.revision_id === revisionId)
      .sort((a, b) => Number(b.review_sequence ?? 0) - Number(a.review_sequence ?? 0));
    return {
      revision_id: revision.id, entity_id: revision.entity_id,
      revision_version: revision.revision_version, state: revision.revision_state,
      evidence: evidence.map((item) => ({
        kind: item.evidence_kind, scope: item.evidence_scope ?? null, summary: item.source_summary,
        reference: item.evidence_reference ?? null, status: item.permission_status ?? null,
        approved_at: item.approved_at ?? null,
        matches_current_revision: item.permission_status === "approved"
          && item.approved_revision_version === revision.revision_version
          && typeof item.approved_payload_hash === "string",
      })),
    };
  },
});

export const publishedAchievement = query({
  args: { id: v.string() },
  returns: v.union(v.null(), v.any()),
  handler: async (ctx, { id }) => {
    await requireStaffCapability(ctx, "content:draft");
    const published = await rowById(ctx, "achievements", id);
    if (!published || published.publication_state !== "published") return null;
    const { id: _id, public_version: publicVersion, ...fields } = published;
    return { entityId: _id, publicVersion, payload: { kind: "achievement", schema_version: 1, ...fields } };
  },
});
