/* eslint-disable @typescript-eslint/no-explicit-any -- sourceRows compatibility layer; domain validators constrain payloads. */
import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireStaffCapability } from "./staff";
import { validateEventPayload, validateNoticePayload } from "./domain/events_notices";
import { getSourceRow, insertSourceRow, listSourceRows, nowIso, patchSourceRow, payloadHash, recordAudit, expectRevision, expectRevisionVersion } from "./writeHelpers";

const kindValidator = v.union(v.literal("event"), v.literal("notice"));
const reviewStatus = v.union(v.literal("pending"), v.literal("approved"), v.literal("denied"));
function parse(kind: "event" | "notice", payload: unknown, strict = false) {
  const result = kind === "event" ? validateEventPayload(payload, strict) : validateNoticePayload(payload, strict);
  if (!result.success) throw new ConvexError("invalid_activity_payload");
  return result.data;
}
async function revision(ctx: any, id: string, kind: "event" | "notice") {
  const row = await getSourceRow(ctx, "content_revisions", id);
  if (!row) throw new ConvexError("revision_not_found");
  return { row, revision: expectRevision(row.record, kind) };
}
const snapshotTable = (kind: "event" | "notice") => kind === "event" ? "events" : "notices";

export const createDraft = mutation({
  args: { kind: kindValidator, entityId: v.union(v.string(), v.null()), expectedPublicVersion: v.union(v.number(), v.null()), payload: v.any() },
  returns: v.object({ id: v.string(), entity_id: v.string(), revision_version: v.number() }),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft");
    const payload = parse(args.kind, args.payload);
    if (payload.kind !== args.kind) throw new ConvexError("content_kind_mismatch");
    const now = nowIso(); let entityId = args.entityId; let base = 0;
    if (entityId === null) {
      if (args.expectedPublicVersion !== null) throw new ConvexError("unexpected_public_version");
      entityId = crypto.randomUUID();
      await insertSourceRow(ctx, "content_entities", { id: entityId, content_kind: args.kind, current_public_version: 0, verification_state: "pending", created_at: now, updated_at: now });
    } else {
      const entity = await getSourceRow(ctx, "content_entities", entityId);
      if (!entity || entity.record.content_kind !== args.kind) throw new ConvexError("content_not_found");
      base = entity.record.current_public_version;
      if (args.expectedPublicVersion !== base) throw new ConvexError("public_content_changed_reload");
      const open = (await listSourceRows(ctx, "content_revisions")).find(({ record }) => record.entity_id === entityId && record.content_kind === args.kind && ["draft", "submitted"].includes(record.revision_state));
      if (open) return { id: open.record.id, entity_id: entityId, revision_version: open.record.revision_version };
    }
    const all = (await listSourceRows(ctx, "content_revisions")).map(({ record }) => record).filter((row) => row.entity_id === entityId);
    const id = crypto.randomUUID(); const number = Math.max(0, ...all.map((row) => Number(row.revision_number) || 0)) + 1;
    await insertSourceRow(ctx, "content_revisions", { id, entity_id: entityId, content_kind: args.kind, schema_version: 1, payload, base_public_version: base, revision_number: number, revision_state: "draft", author_id: userId, decision_actor_id: null, rejection_reason: null, created_at: now, submitted_at: null, decided_at: null, revision_version: 1, updated_at: now });
    await recordAudit(ctx, userId, entityId, id, "create", [`${args.kind} draft`], now);
    return { id, entity_id: entityId, revision_version: 1 };
  },
});

export const saveDraft = mutation({
  args: { kind: kindValidator, revisionId: v.string(), expectedVersion: v.number(), payload: v.any() }, returns: v.number(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft"); const { row, revision: current } = await revision(ctx, args.revisionId, args.kind);
    expectRevisionVersion(current, args.expectedVersion); if (current.revision_state !== "draft") throw new ConvexError("only_drafts_can_be_saved");
    const payload = parse(args.kind, args.payload); if (payload.kind !== args.kind) throw new ConvexError("content_kind_mismatch");
    const now = nowIso(); const next = current.revision_version + 1;
    await ctx.db.patch(row._id, { record: { ...current, payload, revision_version: next, updated_at: now } });
    await recordAudit(ctx, userId, current.entity_id, current.id, "save", [`${args.kind} draft`], now); return next;
  },
});

export const submitDraft = mutation({
  args: { kind: kindValidator, revisionId: v.string(), expectedVersion: v.number() }, returns: v.number(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft"); const { row, revision: current } = await revision(ctx, args.revisionId, args.kind);
    expectRevisionVersion(current, args.expectedVersion); if (current.revision_state !== "draft") throw new ConvexError("only_drafts_can_be_submitted");
    const payload = parse(args.kind, current.payload, true); const table = snapshotTable(args.kind);
    const existing = (await listSourceRows(ctx, table)).map(({ record }) => record);
    const revisions = (await listSourceRows(ctx, "content_revisions")).map(({ record }) => record);
    if (existing.some((item) => String(item.slug).toLowerCase() === payload.slug.toLowerCase() && item.id !== current.entity_id)
      || revisions.some((item) => item.id !== current.id && item.entity_id !== current.entity_id && item.content_kind === args.kind && ["draft", "submitted"].includes(item.revision_state) && String(item.payload?.slug).toLowerCase() === payload.slug.toLowerCase())) throw new ConvexError("slug_already_in_use");
    if ("cover_media_id" in payload && payload.cover_media_id) { const media = await getSourceRow(ctx, "media_assets", payload.cover_media_id); if (!media || media.record.publication_state !== "published" || media.record.is_archived) throw new ConvexError("approved_cover_media_required"); }
    const now = nowIso(); const next = current.revision_version + 1;
    await ctx.db.patch(row._id, { record: { ...current, revision_state: "submitted", submitted_at: now, revision_version: next, updated_at: now } });
    await recordAudit(ctx, userId, current.entity_id, current.id, "submit", [`${args.kind} revision`], now); return next;
  },
});

export const revisionOperation = mutation({
  args: { kind: kindValidator, revisionId: v.string(), expectedVersion: v.number(), operation: v.union(v.literal("reopen"), v.literal("verify"), v.literal("reject")), sourceSummary: v.optional(v.string()), reference: v.optional(v.union(v.string(), v.null())), status: v.optional(reviewStatus), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const canPublish = args.operation !== "reopen"; const { userId } = await requireStaffCapability(ctx, canPublish ? "content:publish" : "content:draft");
    const { row, revision: current } = await revision(ctx, args.revisionId, args.kind); expectRevisionVersion(current, args.expectedVersion); const now = nowIso();
    if (args.operation === "reopen") {
      if (!["submitted", "rejected"].includes(current.revision_state)) throw new ConvexError("revision_not_reopenable");
      await ctx.db.patch(row._id, { record: { ...current, revision_state: "draft", submitted_at: null, decision_actor_id: null, decided_at: null, rejection_reason: null, revision_version: current.revision_version + 1, updated_at: now } });
    } else if (args.operation === "verify") {
      const summary = args.sourceSummary?.trim() ?? ""; const reference = args.reference?.trim() || null; const status = args.status;
      if (current.revision_state !== "submitted" || !summary || summary.length > 1000 || (reference && reference.length > 1000) || !status) throw new ConvexError("verification_fields_invalid");
      await insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: current.entity_id, revision_id: current.id, evidence_kind: "verification", evidence_scope: "activity_verification", source_summary: summary, permission_status: status, evidence_reference: reference, approved_by: status === "approved" ? userId : null, approved_at: status === "approved" ? now : null, approved_payload_hash: status === "approved" ? await payloadHash(current.payload) : null, approved_revision_version: status === "approved" ? current.revision_version : null, reviewed_at: now, created_at: now });
    } else {
      const reason = args.reason?.trim() ?? ""; if (current.revision_state !== "submitted" || reason.length < 5 || reason.length > 1000) throw new ConvexError("rejection_reason_invalid");
      await ctx.db.patch(row._id, { record: { ...current, revision_state: "rejected", rejection_reason: reason, decision_actor_id: userId, decided_at: now, revision_version: current.revision_version + 1, updated_at: now } });
    }
    await recordAudit(ctx, userId, current.entity_id, current.id, args.operation, [args.kind, args.operation], now); return null;
  },
});

export const publish = mutation({
  args: { kind: kindValidator, revisionId: v.string(), expectedVersion: v.number(), expectedPublicVersion: v.number() },
  returns: v.object({ entity_id: v.string(), slug: v.string(), old_slug: v.union(v.string(), v.null()), public_version: v.number() }),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:publish"); const { row, revision: current } = await revision(ctx, args.revisionId, args.kind);
    expectRevisionVersion(current, args.expectedVersion); if (current.revision_state !== "submitted" || current.base_public_version !== args.expectedPublicVersion) throw new ConvexError("public_content_changed_reload");
    const entity = await getSourceRow(ctx, "content_entities", current.entity_id); if (!entity || entity.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("public_content_changed_reload");
    const payload = parse(args.kind, current.payload, true); const evidence = (await listSourceRows(ctx, "content_evidence")).map(({ record }) => record);
    const approvedHash = await payloadHash(current.payload); const verified = evidence.some((e) => e.revision_id === current.id && e.evidence_scope === "activity_verification" && e.permission_status === "approved" && e.approved_by && e.approved_revision_version === current.revision_version && e.approved_payload_hash === approvedHash);
    if (!verified) throw new ConvexError("approved_verification_for_current_revision_required");
    const table = snapshotTable(args.kind); const existing = await getSourceRow(ctx, table, current.entity_id); const version = args.expectedPublicVersion + 1; const now = nowIso();
    const clean = Object.fromEntries(Object.entries(payload).filter(([key]) => key !== "kind" && key !== "schema_version"));
    const published = { id: current.entity_id, ...clean, publication_state: "published", is_archived: false, public_version: version, published_at: now, created_at: existing?.record.created_at ?? now, updated_at: now };
    if (existing) await ctx.db.patch(existing._id, { record: published }); else await insertSourceRow(ctx, table, published);
    await patchSourceRow(ctx, "content_entities", current.entity_id, { ...entity.record, current_public_version: version, verification_state: "verified", updated_at: now });
    await ctx.db.patch(row._id, { record: { ...current, revision_state: "published", decision_actor_id: userId, decided_at: now, revision_version: current.revision_version + 1, updated_at: now } });
    await insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: current.entity_id, revision_id: current.id, evidence_kind: "approval", evidence_scope: "activity_verification", source_summary: "Administrator publication decision", permission_status: "approved", approved_by: userId, approved_at: now, created_at: now });
    await recordAudit(ctx, userId, current.entity_id, current.id, "publish", [`${args.kind} public snapshot`], now);
    return { entity_id: current.entity_id, slug: payload.slug, old_slug: existing?.record.slug ?? null, public_version: version };
  },
});

export const setVisibility = mutation({
  args: { kind: kindValidator, entityId: v.string(), expectedPublicVersion: v.number(), operation: v.union(v.literal("unpublish"), v.literal("archive"), v.literal("unarchive")) }, returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:publish"); const [entity, item] = await Promise.all([getSourceRow(ctx, "content_entities", args.entityId), getSourceRow(ctx, snapshotTable(args.kind), args.entityId)]);
    if (!entity || entity.record.content_kind !== args.kind || !item || entity.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("content_changed_reload");
    if (args.operation !== "unarchive" && item.record.publication_state !== "published") throw new ConvexError("content_not_published");
    if (args.operation === "unarchive" && item.record.is_archived !== true) throw new ConvexError("content_not_archived");
    const now = nowIso(); const version = args.expectedPublicVersion + 1;
    await patchSourceRow(ctx, snapshotTable(args.kind), args.entityId, { ...item.record, ...(args.operation === "unpublish" ? { publication_state: "unpublished", published_at: null } : { is_archived: args.operation === "archive" }), public_version: version, updated_at: now });
    await patchSourceRow(ctx, "content_entities", args.entityId, { ...entity.record, current_public_version: version, updated_at: now });
    await recordAudit(ctx, userId, args.entityId, null, `${args.kind}_${args.operation}`, ["visibility"], now); return null;
  },
});
