/* eslint-disable @typescript-eslint/no-explicit-any -- sourceRows compatibility layer; achievement payloads are domain-validated. */
import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireStaffCapability } from "./staff";
import { validateAchievement } from "./domain/achievements";
import { expectRevision, expectRevisionVersion, getSourceRow, insertSourceRow, listSourceRows, nowIso, patchSourceRow, payloadHash, recordAudit } from "./writeHelpers";

const status = v.union(v.literal("pending"), v.literal("approved"), v.literal("denied"));
function parse(payload: unknown) { const result = validateAchievement(payload); if (!result.success) throw new ConvexError("invalid_achievement_payload"); return result.data; }
async function revision(ctx: any, id: string) { const row = await getSourceRow(ctx, "content_revisions", id); if (!row) throw new ConvexError("revision_not_found"); return { row, revision: expectRevision(row.record, "achievement") }; }

export const createDraft = mutation({
  args: { entityId: v.union(v.string(), v.null()), expectedPublicVersion: v.union(v.number(), v.null()), payload: v.any() }, returns: v.object({ id: v.string(), entity_id: v.string(), revision_version: v.number() }),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft"); const payload = parse(args.payload); const now = nowIso(); let entityId = args.entityId; let base = 0;
    if (entityId === null) {
      if (args.expectedPublicVersion !== null) throw new ConvexError("unexpected_public_version");
      entityId = crypto.randomUUID(); await insertSourceRow(ctx, "content_entities", { id: entityId, content_kind: "achievement", current_public_version: 0, verification_state: "pending", created_at: now, updated_at: now });
    } else {
      const entity = await getSourceRow(ctx, "content_entities", entityId); if (!entity || entity.record.content_kind !== "achievement") throw new ConvexError("achievement_not_found");
      base = entity.record.current_public_version; if (args.expectedPublicVersion !== base) throw new ConvexError("public_content_changed_reload");
      const open = (await listSourceRows(ctx, "content_revisions")).find(({ record }) => record.entity_id === entityId && record.content_kind === "achievement" && ["draft", "submitted"].includes(record.revision_state));
      if (open) return { id: open.record.id, entity_id: entityId, revision_version: open.record.revision_version };
    }
    const revisions = (await listSourceRows(ctx, "content_revisions")).map(({ record }) => record).filter((record) => record.entity_id === entityId);
    const id = crypto.randomUUID(); const revisionNumber = Math.max(0, ...revisions.map((record) => Number(record.revision_number) || 0)) + 1;
    await insertSourceRow(ctx, "content_revisions", { id, entity_id: entityId, content_kind: "achievement", schema_version: 1, payload, base_public_version: base, revision_number: revisionNumber, revision_state: "draft", author_id: userId, decision_actor_id: null, rejection_reason: null, created_at: now, submitted_at: null, decided_at: null, revision_version: 1, updated_at: now });
    await recordAudit(ctx, userId, entityId, id, "create", ["achievement draft"], now); return { id, entity_id: entityId, revision_version: 1 };
  },
});

export const saveDraft = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), payload: v.any() }, returns: v.number(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft"); const { row, revision: current } = await revision(ctx, args.revisionId);
    expectRevisionVersion(current, args.expectedVersion); if (current.revision_state !== "draft") throw new ConvexError("only_drafts_can_be_saved"); const payload = parse(args.payload); const now = nowIso(); const next = current.revision_version + 1;
    await ctx.db.patch(row._id, { record: { ...current, payload, revision_version: next, updated_at: now } }); await recordAudit(ctx, userId, current.entity_id, current.id, "save", ["achievement draft"], now); return next;
  },
});

export const submitDraft = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number() }, returns: v.number(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft"); const { row, revision: current } = await revision(ctx, args.revisionId);
    expectRevisionVersion(current, args.expectedVersion); if (current.revision_state !== "draft") throw new ConvexError("only_drafts_can_be_submitted"); const payload = parse(current.payload);
    const all = await Promise.all([listSourceRows(ctx, "achievements"), listSourceRows(ctx, "content_revisions")]);
    if (all[0].some(({ record }) => String(record.slug).toLowerCase() === payload.slug.toLowerCase() && record.id !== current.entity_id)
      || all[1].some(({ record }) => record.id !== current.id && record.entity_id !== current.entity_id && record.content_kind === "achievement" && ["draft", "submitted"].includes(record.revision_state) && String(record.payload?.slug).toLowerCase() === payload.slug.toLowerCase())) throw new ConvexError("slug_already_in_use");
    if (payload.media_id) { const media = await getSourceRow(ctx, "media_assets", payload.media_id); if (!media || media.record.publication_state !== "published" || media.record.is_archived || media.record.category !== "achievement") throw new ConvexError("approved_achievement_media_required"); }
    const now = nowIso(); const next = current.revision_version + 1; await ctx.db.patch(row._id, { record: { ...current, revision_state: "submitted", submitted_at: now, revision_version: next, updated_at: now } });
    await recordAudit(ctx, userId, current.entity_id, current.id, "submit", ["achievement revision"], now); return next;
  },
});

export const revisionOperation = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), operation: v.union(v.literal("attach-evidence"), v.literal("reopen"), v.literal("review"), v.literal("reject")), sourceSummary: v.optional(v.string()), reference: v.optional(v.union(v.string(), v.null())), verificationStatus: v.optional(status), permissionStatus: v.optional(v.union(v.literal("not_applicable"), status)), reason: v.optional(v.string()) }, returns: v.null(),
  handler: async (ctx, args) => {
    const drafting = args.operation === "attach-evidence" || args.operation === "reopen"; const { userId } = await requireStaffCapability(ctx, drafting ? "content:draft" : "content:publish");
    const { row, revision: current } = await revision(ctx, args.revisionId); expectRevisionVersion(current, args.expectedVersion); const now = nowIso();
    if (args.operation === "reopen") {
      if (!["submitted", "rejected"].includes(current.revision_state)) throw new ConvexError("revision_not_reopenable");
      await ctx.db.patch(row._id, { record: { ...current, revision_state: "draft", submitted_at: null, decision_actor_id: null, decided_at: null, rejection_reason: null, revision_version: current.revision_version + 1, updated_at: now } });
    } else if (args.operation === "attach-evidence") {
      const summary = args.sourceSummary?.trim() ?? ""; const reference = args.reference?.trim() || null;
      if (!summary || summary.length > 1000 || (reference && reference.length > 1000) || current.revision_state !== "draft") throw new ConvexError("evidence_fields_invalid");
      const seq = (await listSourceRows(ctx, "content_evidence")).map(({ record }) => Number(record.review_sequence) || 0);
      await insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: current.entity_id, revision_id: current.id, evidence_kind: "source", evidence_scope: "achievement_source", source_summary: summary, evidence_reference: reference, permission_status: "pending", review_sequence: Math.max(0, ...seq) + 1, created_at: now });
    } else if (args.operation === "review") {
      const summary = args.sourceSummary?.trim() ?? ""; const reference = args.reference?.trim() || null; const verification = args.verificationStatus; const permission = args.permissionStatus;
      if (current.revision_state !== "submitted" || !summary || summary.length > 1000 || (reference && reference.length > 1000) || !verification || !permission) throw new ConvexError("review_fields_invalid");
      const payload = parse(current.payload); if (payload.subject_type === "individual" && permission === "not_applicable") throw new ConvexError("individual_permission_required");
      const hash = await payloadHash(current.payload);
      const add = async (scope: string, evidenceKind: string, text: string, decision: string) => insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: current.entity_id, revision_id: current.id, evidence_kind: evidenceKind, evidence_scope: scope, source_summary: text, permission_status: decision, evidence_reference: reference, approved_by: decision === "approved" ? userId : null, approved_at: decision === "approved" ? now : null, approved_payload_hash: decision === "approved" ? hash : null, approved_revision_version: decision === "approved" ? current.revision_version : null, reviewed_at: now, created_at: now });
      await add("achievement_verification", "verification", summary, verification);
      if (payload.subject_type === "individual") await add("achievement_permission", "permission", "Individual name publication permission record", permission);
    } else {
      const reason = args.reason?.trim() ?? ""; if (current.revision_state !== "submitted" || reason.length < 5 || reason.length > 1000) throw new ConvexError("rejection_reason_invalid");
      await ctx.db.patch(row._id, { record: { ...current, revision_state: "rejected", rejection_reason: reason, decision_actor_id: userId, decided_at: now, revision_version: current.revision_version + 1, updated_at: now } });
    }
    await recordAudit(ctx, userId, current.entity_id, current.id, args.operation, ["achievement", args.operation], now); return null;
  },
});

export const publish = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), expectedPublicVersion: v.number() }, returns: v.object({ entity_id: v.string(), slug: v.string(), public_version: v.number() }),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:publish"); const { row, revision: current } = await revision(ctx, args.revisionId); expectRevisionVersion(current, args.expectedVersion);
    if (current.revision_state !== "submitted" || current.base_public_version !== args.expectedPublicVersion) throw new ConvexError("public_content_changed_reload");
    const entity = await getSourceRow(ctx, "content_entities", current.entity_id); if (!entity || entity.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("public_content_changed_reload");
    const payload = parse(current.payload); const evidence = (await listSourceRows(ctx, "content_evidence")).map(({ record }) => record); const hash = await payloadHash(current.payload);
    const approved = (scope: string) => evidence.some((item) => item.revision_id === current.id && item.evidence_scope === scope && item.permission_status === "approved" && item.approved_by && item.approved_revision_version === current.revision_version && item.approved_payload_hash === hash);
    if (!approved("achievement_verification")) throw new ConvexError("approved_verification_for_current_revision_required");
    if (payload.subject_type === "individual" && !approved("achievement_permission")) throw new ConvexError("approved_individual_permission_for_current_revision_required");
    if (payload.media_id) { const media = await getSourceRow(ctx, "media_assets", payload.media_id); if (!media || media.record.publication_state !== "published" || media.record.is_archived || media.record.category !== "achievement") throw new ConvexError("approved_achievement_media_required"); }
    const old = await getSourceRow(ctx, "achievements", current.entity_id); const version = args.expectedPublicVersion + 1; const now = nowIso(); const clean = Object.fromEntries(Object.entries(payload).filter(([key]) => key !== "kind" && key !== "schema_version"));
    const published = { id: current.entity_id, ...clean, publication_state: "published", is_archived: false, public_version: version, published_at: now, created_at: old?.record.created_at ?? now, updated_at: now };
    if (old) await ctx.db.patch(old._id, { record: published }); else await insertSourceRow(ctx, "achievements", published);
    await patchSourceRow(ctx, "content_entities", current.entity_id, { ...entity.record, current_public_version: version, verification_state: "verified", updated_at: now });
    await ctx.db.patch(row._id, { record: { ...current, revision_state: "published", decision_actor_id: userId, decided_at: now, revision_version: current.revision_version + 1, updated_at: now } });
    await recordAudit(ctx, userId, current.entity_id, current.id, "achievement_publish", ["achievement snapshot"], now); return { entity_id: current.entity_id, slug: payload.slug, public_version: version };
  },
});

export const setVisibility = mutation({
  args: { entityId: v.string(), expectedPublicVersion: v.number(), operation: v.union(v.literal("unpublish"), v.literal("archive"), v.literal("unarchive")) }, returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:publish"); const [entity, item] = await Promise.all([getSourceRow(ctx, "content_entities", args.entityId), getSourceRow(ctx, "achievements", args.entityId)]);
    if (!entity || entity.record.content_kind !== "achievement" || !item || entity.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("content_changed_reload");
    if (args.operation !== "unarchive" && item.record.publication_state !== "published") throw new ConvexError("content_not_published"); if (args.operation === "unarchive" && item.record.is_archived !== true) throw new ConvexError("content_not_archived");
    const now = nowIso(); const version = args.expectedPublicVersion + 1; await patchSourceRow(ctx, "achievements", args.entityId, { ...item.record, ...(args.operation === "unpublish" ? { publication_state: "unpublished", published_at: null } : { is_archived: args.operation === "archive" }), public_version: version, updated_at: now });
    await patchSourceRow(ctx, "content_entities", args.entityId, { ...entity.record, current_public_version: version, ...(args.operation === "unpublish" ? { verification_state: "pending" } : {}), updated_at: now });
    await recordAudit(ctx, userId, args.entityId, null, `achievement_${args.operation}`, ["achievement visibility"], now); return null;
  },
});
