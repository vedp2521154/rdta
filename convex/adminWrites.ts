/* eslint-disable @typescript-eslint/no-explicit-any -- sourceRows compatibility layer; payload schemas validate writes. */
import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireStaffCapability } from "./staff";
import { validateClubPayload } from "./domain/club_revisions";
import {
  currentEvidenceApproved,
  expectRevision,
  expectRevisionVersion,
  getSourceRow,
  insertSourceRow,
  listSourceRows,
  nowIso,
  patchSourceRow,
  payloadHash,
  recordAudit,
} from "./writeHelpers";

const permissionStatus = v.union(v.literal("approved"), v.literal("pending"), v.literal("denied"));

function parseClub(payload: unknown, strict = false) {
  const result = validateClubPayload(payload, strict);
  if (!result.success) throw new ConvexError("invalid_club_payload");
  return result.data;
}

async function getClubRevision(ctx: any, revisionId: string) {
  const row = await getSourceRow(ctx, "content_revisions", revisionId);
  if (!row) throw new ConvexError("revision_not_found");
  const revision = expectRevision(row.record, "club");
  return { row, revision };
}

async function addClubAudit(ctx: any, actorId: string, revision: any, action: string, changedFields: unknown, now: string) {
  await recordAudit(ctx, actorId, revision.entity_id, revision.id, action, changedFields, now);
}

async function verifyClubPublishRequirements(ctx: any, revision: any, entity: any) {
  const evidenceRows = await listSourceRows(ctx, "content_evidence");
  const evidence = evidenceRows.map((row) => row.record).filter((item) => item.revision_id === revision.id);
  for (const scope of ["verification", "contact_permission", "location_permission"]) {
    if (!currentEvidenceApproved(evidence, revision, scope)) throw new ConvexError(`approved_${scope}_for_current_revision_required`);
  }
  if (!entity.fact_owner || !String(entity.fact_owner).trim()) throw new ConvexError("private_fact_owner_required");
}

export const createClubDraft = mutation({
  args: {
    entityId: v.union(v.string(), v.null()),
    payload: v.any(),
    factOwner: v.string(),
    expectedPublicVersion: v.union(v.number(), v.null()),
  },
  returns: v.object({ id: v.string(), entity_id: v.string(), revision_number: v.number(), revision_version: v.number() }),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:draft");
    const payload = parseClub(args.payload);
    const factOwner = args.factOwner.trim();
    if (factOwner.length < 1 || factOwner.length > 160) throw new ConvexError("private_fact_owner_required");
    const now = nowIso();
    let entityId = args.entityId;
    let basePublicVersion = 0;
    if (entityId === null) {
      if (args.expectedPublicVersion !== null) throw new ConvexError("new_club_has_no_public_version");
      entityId = crypto.randomUUID();
      await insertSourceRow(ctx, "content_entities", {
        id: entityId, content_kind: "club", current_public_version: 0,
        fact_owner: factOwner, verification_state: "pending", created_at: now, updated_at: now,
      });
    } else {
      const entityRow = await getSourceRow(ctx, "content_entities", entityId);
      if (!entityRow || entityRow.record.content_kind !== "club") throw new ConvexError("club_not_found");
      basePublicVersion = entityRow.record.current_public_version;
      if (args.expectedPublicVersion === null || basePublicVersion !== args.expectedPublicVersion) throw new ConvexError("public_club_changed_reload");
      const openRevision = (await listSourceRows(ctx, "content_revisions")).some(({ record }) => record.entity_id === entityId && record.content_kind === "club" && ["draft", "submitted"].includes(record.revision_state));
      if (openRevision) throw new ConvexError("open_revision_already_exists");
      await patchSourceRow(ctx, "content_entities", entityId, { ...entityRow.record, fact_owner: factOwner, verification_state: "pending", updated_at: now });
    }
    const revisions = (await listSourceRows(ctx, "content_revisions")).map((row) => row.record).filter((row) => row.entity_id === entityId);
    const revisionId = crypto.randomUUID();
    const revisionNumber = Math.max(0, ...revisions.map((row) => Number(row.revision_number) || 0)) + 1;
    await insertSourceRow(ctx, "content_revisions", {
      id: revisionId, entity_id: entityId, content_kind: "club", schema_version: 1, payload,
      base_public_version: basePublicVersion, revision_number: revisionNumber, revision_state: "draft",
      author_id: actorId, decision_actor_id: null, rejection_reason: null,
      created_at: now, submitted_at: null, decided_at: null, revision_version: 1, updated_at: now,
    });
    await recordAudit(ctx, actorId, entityId, revisionId, "create", ["club draft"], now);
    return { id: revisionId, entity_id: entityId, revision_number: revisionNumber, revision_version: 1 };
  },
});

export const saveClubDraft = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), payload: v.any(), factOwner: v.string() },
  returns: v.number(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:draft");
    const { row, revision } = await getClubRevision(ctx, args.revisionId);
    expectRevisionVersion(revision, args.expectedVersion);
    if (revision.revision_state !== "draft") throw new ConvexError("only_drafts_can_be_saved");
    const payload = parseClub(args.payload);
    const factOwner = args.factOwner.trim();
    if (factOwner.length < 1 || factOwner.length > 160) throw new ConvexError("private_fact_owner_required");
    const now = nowIso();
    const version = revision.revision_version + 1;
    const updated = { ...revision, payload, revision_state: "draft", rejection_reason: null, submitted_at: null, revision_version: version, updated_at: now };
    await ctx.db.patch(row._id, { record: updated });
    const entityRow = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (!entityRow) throw new ConvexError("club_not_found");
    await patchSourceRow(ctx, "content_entities", revision.entity_id, { ...entityRow.record, fact_owner: factOwner, verification_state: "pending", updated_at: now });
    await addClubAudit(ctx, actorId, revision, "save", ["club draft"], now);
    return version;
  },
});

export const submitClubRevision = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number() },
  returns: v.number(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:draft");
    const { row, revision } = await getClubRevision(ctx, args.revisionId);
    expectRevisionVersion(revision, args.expectedVersion);
    if (revision.revision_state !== "draft") throw new ConvexError("only_drafts_can_be_submitted");
    const payload = parseClub(revision.payload, true);
    const entityRow = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (!entityRow || !String(entityRow.record.fact_owner ?? "").trim()) throw new ConvexError("private_fact_owner_required");
    const locality = await getSourceRow(ctx, "localities", payload.locality_id);
    if (!locality?.record.enabled) throw new ConvexError("enabled_locality_required");
    if (payload.cover_media_id) {
      const media = await getSourceRow(ctx, "media_assets", payload.cover_media_id);
      if (!media || media.record.publication_state !== "published") throw new ConvexError("approved_cover_media_required");
    }
    const duplicate = (await listSourceRows(ctx, "clubs")).some(({ record }) => record.slug === payload.slug && record.id !== revision.entity_id);
    if (duplicate) throw new ConvexError("slug_already_in_use");
    const now = nowIso();
    const version = revision.revision_version + 1;
    await ctx.db.patch(row._id, { record: { ...revision, revision_state: "submitted", submitted_at: now, revision_version: version, updated_at: now } });
    await addClubAudit(ctx, actorId, revision, "submit", ["club revision"], now);
    return version;
  },
});

export const reopenClubRevision = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number() },
  returns: v.number(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:draft");
    const { row, revision } = await getClubRevision(ctx, args.revisionId);
    expectRevisionVersion(revision, args.expectedVersion);
    if (!["submitted", "rejected"].includes(revision.revision_state)) throw new ConvexError("only_submitted_or_rejected_revisions_can_reopen");
    const now = nowIso();
    const version = revision.revision_version + 1;
    await ctx.db.patch(row._id, { record: {
      ...revision, revision_state: "draft", submitted_at: null, decision_actor_id: null,
      decided_at: null, rejection_reason: null, revision_version: version, updated_at: now,
    } });
    const entityRow = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (entityRow) await patchSourceRow(ctx, "content_entities", revision.entity_id, { ...entityRow.record, verification_state: "pending", updated_at: now });
    await addClubAudit(ctx, actorId, revision, "reopen", ["club revision"], now);
    return version;
  },
});

export const recordClubReview = mutation({
  args: {
    revisionId: v.string(), expectedVersion: v.number(), factOwner: v.string(), sourceSummary: v.string(),
    reference: v.union(v.string(), v.null()), contactPermission: permissionStatus,
    locationPermission: permissionStatus, notes: v.union(v.string(), v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:publish");
    const { revision } = await getClubRevision(ctx, args.revisionId);
    expectRevisionVersion(revision, args.expectedVersion);
    if (revision.revision_state !== "submitted") throw new ConvexError("only_submitted_revisions_can_be_reviewed");
    const factOwner = args.factOwner.trim();
    const summary = args.sourceSummary.trim();
    const reference = args.reference?.trim() || null;
    const notes = args.notes?.trim() || null;
    if (factOwner.length < 1 || factOwner.length > 160 || summary.length < 1 || summary.length > 1000
      || (reference && reference.length > 1000) || (notes && notes.length > 2000)) throw new ConvexError("review_fields_invalid");
    const entityRow = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (!entityRow) throw new ConvexError("club_not_found");
    const now = nowIso();
    await patchSourceRow(ctx, "content_entities", revision.entity_id, { ...entityRow.record, fact_owner: factOwner, verification_state: "verified", updated_at: now });
    const evidence = (await listSourceRows(ctx, "content_evidence")).map((row) => row.record);
    let sequence = Math.max(0, ...evidence.map((item) => Number(item.review_sequence) || 0));
    const hash = await payloadHash(revision.payload);
    const common = {
      entity_id: revision.entity_id, revision_id: revision.id, approved_by: actorId,
      approved_at: now, approved_payload_hash: hash, approved_revision_version: revision.revision_version,
      review_notes: notes, reviewed_at: now, created_at: now,
    };
    for (const [scope, status, evidenceKind, source] of [
      ["verification", "approved", "verification", summary],
      ["contact_permission", args.contactPermission, "permission", "Public club contact permission"],
      ["location_permission", args.locationPermission, "permission", "Training location permission"],
    ] as const) {
      sequence += 1;
      await insertSourceRow(ctx, "content_evidence", {
        id: crypto.randomUUID(), ...common, evidence_kind: evidenceKind, evidence_scope: scope,
        source_summary: source, permission_status: status,
        evidence_reference: scope === "verification" ? reference : null,
        review_sequence: sequence,
      });
    }
    await addClubAudit(ctx, actorId, revision, "verify", ["facts", "contact permission", "location permission"], now);
    return null;
  },
});

export const rejectClubRevision = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), reason: v.string() },
  returns: v.number(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:publish");
    const { row, revision } = await getClubRevision(ctx, args.revisionId);
    expectRevisionVersion(revision, args.expectedVersion);
    if (revision.revision_state !== "submitted") throw new ConvexError("only_submitted_revisions_can_be_rejected");
    const reason = args.reason.trim();
    if (reason.length < 1 || reason.length > 1000) throw new ConvexError("rejection_reason_required");
    const now = nowIso();
    const version = revision.revision_version + 1;
    await ctx.db.patch(row._id, { record: { ...revision, revision_state: "rejected", rejection_reason: reason, decision_actor_id: actorId, decided_at: now, revision_version: version, updated_at: now } });
    const entityRow = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (entityRow) await patchSourceRow(ctx, "content_entities", revision.entity_id, { ...entityRow.record, verification_state: "rejected", updated_at: now });
    await addClubAudit(ctx, actorId, revision, "reject", { revision_state: "rejected", reason }, now);
    return version;
  },
});

export const publishClubRevision = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), expectedPublicVersion: v.number() },
  returns: v.any(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:publish");
    const { row, revision } = await getClubRevision(ctx, args.revisionId);
    expectRevisionVersion(revision, args.expectedVersion);
    if (revision.revision_state !== "submitted") throw new ConvexError("only_submitted_revisions_can_publish");
    if (revision.base_public_version !== args.expectedPublicVersion) throw new ConvexError("public_content_changed_reload_revision");
    const entityRow = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (!entityRow || entityRow.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("public_content_changed_reload_revision");
    const payload = parseClub(revision.payload, true);
    await verifyClubPublishRequirements(ctx, revision, entityRow.record);
    const duplicate = (await listSourceRows(ctx, "clubs")).some(({ record }) => record.slug === payload.slug && record.id !== revision.entity_id);
    if (duplicate) throw new ConvexError("slug_already_in_use");
    const oldClub = await getSourceRow(ctx, "clubs", revision.entity_id);
    const publicVersion = args.expectedPublicVersion + 1;
    const clubFields = Object.fromEntries(Object.entries(payload).filter(([key]) => key !== "kind" && key !== "schema_version"));
    const now = nowIso();
    const published = {
      id: revision.entity_id, ...clubFields,
      publication_state: "published", is_archived: oldClub?.record.is_archived ?? false,
      public_version: publicVersion, published_at: now,
      created_at: oldClub?.record.created_at ?? now, updated_at: now,
    };
    if (oldClub) await ctx.db.patch(oldClub._id, { record: published });
    else await insertSourceRow(ctx, "clubs", published);
    await patchSourceRow(ctx, "content_entities", revision.entity_id, {
      ...entityRow.record, current_public_version: publicVersion, verification_state: "verified", updated_at: now,
    });
    await ctx.db.patch(row._id, { record: {
      ...revision, revision_state: "published", decision_actor_id: actorId,
      decided_at: now, revision_version: revision.revision_version + 1, updated_at: now,
    } });
    await addClubAudit(ctx, actorId, revision, "publish", ["club public snapshot"], now);
    return { entity_id: revision.entity_id, slug: payload.slug, old_slug: oldClub?.record.slug ?? null, public_version: publicVersion };
  },
});

export const setClubVisibility = mutation({
  args: { entityId: v.string(), expectedPublicVersion: v.number(), operation: v.union(v.literal("unpublish"), v.literal("archive"), v.literal("unarchive")) },
  returns: v.any(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "content:publish");
    const [entityRow, clubRow] = await Promise.all([
      getSourceRow(ctx, "content_entities", args.entityId), getSourceRow(ctx, "clubs", args.entityId),
    ]);
    if (!entityRow || entityRow.record.content_kind !== "club" || !clubRow) throw new ConvexError("club_not_found");
    if (entityRow.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("club_changed_reload_current_content");
    if (clubRow.record.publication_state !== "published" && args.operation !== "unarchive") throw new ConvexError("club_not_currently_published");
    if (args.operation === "unarchive" && clubRow.record.is_archived !== true) throw new ConvexError("club_not_archived");
    const publicVersion = args.expectedPublicVersion + 1;
    const now = nowIso();
    await patchSourceRow(ctx, "clubs", args.entityId, {
      ...clubRow.record,
      ...(args.operation === "unpublish" ? { publication_state: "unpublished", published_at: null } : { is_archived: args.operation === "archive" }),
      public_version: publicVersion, updated_at: now,
    });
    await patchSourceRow(ctx, "content_entities", args.entityId, { ...entityRow.record, current_public_version: publicVersion, updated_at: now });
    await recordAudit(ctx, actorId, args.entityId, null, args.operation, ["club visibility"], now);
    return { entity_id: args.entityId, slug: clubRow.record.slug, public_version: publicVersion, operation: args.operation };
  },
});
