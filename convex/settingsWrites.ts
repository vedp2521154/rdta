import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireStaffCapability } from "./staff";
import { validateSiteContent } from "./domain/site_settings";
import { getSourceRow, insertSourceRow, listSourceRows, nowIso, patchSourceRow, recordAudit } from "./writeHelpers";

export const saveLocality = mutation({
  args: { id: v.union(v.string(), v.null()), expectedUpdatedAt: v.union(v.string(), v.null()), label: v.string(), enabled: v.boolean() },
  returns: v.object({ id: v.string(), slug: v.string(), label: v.string(), enabled: v.boolean() }),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "settings:manage");
    const label = args.label.trim().replace(/\s+/g, " ");
    if (label.length < 2 || label.length > 120 || !/[\p{L}\p{N}]/u.test(label)) throw new ConvexError("locality_label_invalid");
    const now = nowIso(); let id = args.id; let slug: string;
    if (id === null) {
      if (args.expectedUpdatedAt !== null) throw new ConvexError("unexpected_updated_at");
      id = crypto.randomUUID(); slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `locality-${id.replaceAll("-", "").slice(0, 8)}`;
      if ((await listSourceRows(ctx, "localities")).some(({ record }) => record.slug === slug)) throw new ConvexError("locality_slug_already_exists");
      await insertSourceRow(ctx, "content_entities", { id, content_kind: "locality", current_public_version: 0, created_at: now, updated_at: now });
      await insertSourceRow(ctx, "localities", { id, label, slug, enabled: args.enabled, created_at: now, updated_at: now });
    } else {
      const locality = await getSourceRow(ctx, "localities", id);
      if (!locality) throw new ConvexError("locality_not_found");
      if (!args.expectedUpdatedAt || locality.record.updated_at !== args.expectedUpdatedAt) throw new ConvexError("locality_changed_reload");
      const clubs = (await listSourceRows(ctx, "clubs")).map(({ record }) => record).filter((club) => club.locality_id === id);
      if (clubs.length > 0 && !args.enabled) throw new ConvexError("locality_used_by_clubs");
      slug = clubs.length > 0 ? locality.record.slug : label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `locality-${id.replaceAll("-", "").slice(0, 8)}`;
      if ((await listSourceRows(ctx, "localities")).some(({ record }) => record.id !== id && record.slug === slug)) throw new ConvexError("locality_slug_already_exists");
      await patchSourceRow(ctx, "localities", id, { ...locality.record, label, slug, enabled: args.enabled, updated_at: now });
    }
    const entity = await getSourceRow(ctx, "content_entities", id);
    if (entity) await patchSourceRow(ctx, "content_entities", id, { ...entity.record, current_public_version: (entity.record.current_public_version ?? 0) + 1, updated_at: now });
    await recordAudit(ctx, userId, id, null, "locality_change", { label, enabled: args.enabled }, now);
    return { id, slug, label, enabled: args.enabled };
  },
});

export const createSiteSettingsDraft = mutation({
  args: {}, returns: v.object({ id: v.string(), revision_version: v.number(), base_public_version: v.number() }),
  handler: async (ctx) => {
    const { userId } = await requireStaffCapability(ctx, "settings:manage"); const entities = (await listSourceRows(ctx, "content_entities")).map(({ record }) => record);
    let entity = entities.find((item) => item.content_kind === "site_content"); const now = nowIso();
    if (!entity) { entity = { id: crypto.randomUUID(), content_kind: "site_content", current_public_version: 0, created_at: now, updated_at: now }; await insertSourceRow(ctx, "content_entities", entity); }
    const revisions = (await listSourceRows(ctx, "content_revisions")).map(({ record }) => record);
    const open = revisions.find((item) => item.entity_id === entity!.id && item.content_kind === "site_content" && ["draft", "submitted"].includes(item.revision_state));
    if (open) return { id: open.id, revision_version: open.revision_version, base_public_version: open.base_public_version };
    const live = (await getSourceRow(ctx, "site_content", entity.id))?.record.content ?? {};
    const version = entity.current_public_version ?? 0; const id = crypto.randomUUID(); const number = Math.max(0, ...revisions.filter((item) => item.entity_id === entity!.id).map((item) => Number(item.revision_number) || 0)) + 1;
    await insertSourceRow(ctx, "content_revisions", { id, entity_id: entity.id, content_kind: "site_content", schema_version: 1, payload: { kind: "site_content", schema_version: 1, content: live }, base_public_version: version, revision_number: number, revision_state: "draft", author_id: userId, decision_actor_id: null, rejection_reason: null, created_at: now, submitted_at: null, decided_at: null, revision_version: 1, updated_at: now });
    await recordAudit(ctx, userId, entity.id, id, "create", ["site settings draft"], now); return { id, revision_version: 1, base_public_version: version };
  },
});

export const saveSiteSettingsDraft = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), expectedPublicVersion: v.number(), content: v.any() }, returns: v.number(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "settings:manage"); const row = await getSourceRow(ctx, "content_revisions", args.revisionId); if (!row) throw new ConvexError("settings_revision_not_found"); const revision = row.record;
    const entity = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (revision.content_kind !== "site_content" || revision.revision_state !== "draft") throw new ConvexError("settings_draft_required");
    if (revision.revision_version !== args.expectedVersion || revision.base_public_version !== args.expectedPublicVersion || entity?.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("settings_changed_reload");
    const result = validateSiteContent(args.content); if (!result.success) throw new ConvexError("site_content_invalid"); const now = nowIso(); const version = revision.revision_version + 1;
    await ctx.db.patch(row._id, { record: { ...revision, payload: { kind: "site_content", schema_version: 1, content: result.data }, revision_version: version, updated_at: now } });
    await recordAudit(ctx, userId, revision.entity_id, revision.id, "save", ["site settings draft"], now); return version;
  },
});

export const submitSiteSettingsDraft = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), expectedPublicVersion: v.number() }, returns: v.number(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "settings:manage"); const row = await getSourceRow(ctx, "content_revisions", args.revisionId); if (!row) throw new ConvexError("settings_revision_not_found"); const revision = row.record;
    const entity = await getSourceRow(ctx, "content_entities", revision.entity_id);
    if (revision.content_kind !== "site_content" || revision.revision_state !== "draft") throw new ConvexError("settings_draft_required");
    if (revision.revision_version !== args.expectedVersion || revision.base_public_version !== args.expectedPublicVersion || entity?.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("settings_changed_reload");
    const result = validateSiteContent(revision.payload?.content, true); if (!result.success) throw new ConvexError("site_content_invalid"); const now = nowIso(); const version = revision.revision_version + 1;
    await ctx.db.patch(row._id, { record: { ...revision, revision_state: "submitted", submitted_at: now, revision_version: version, updated_at: now } });
    await recordAudit(ctx, userId, revision.entity_id, revision.id, "submit", ["site settings"], now); return version;
  },
});

export const siteSettingsOperation = mutation({
  args: { revisionId: v.string(), expectedVersion: v.number(), expectedPublicVersion: v.optional(v.number()), operation: v.union(v.literal("reopen"), v.literal("publish")) }, returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "settings:manage"); const row = await getSourceRow(ctx, "content_revisions", args.revisionId); if (!row) throw new ConvexError("settings_revision_not_found"); const revision = row.record;
    const entity = await getSourceRow(ctx, "content_entities", revision.entity_id); const now = nowIso();
    if (revision.content_kind !== "site_content") throw new ConvexError("settings_revision_not_found");
    if (revision.revision_version !== args.expectedVersion) throw new ConvexError("settings_changed_reload");
    if (args.operation === "reopen") {
      if (!["submitted", "rejected"].includes(revision.revision_state)) throw new ConvexError("settings_revision_not_reopenable");
      await ctx.db.patch(row._id, { record: { ...revision, revision_state: "draft", submitted_at: null, decision_actor_id: null, decided_at: null, rejection_reason: null, revision_version: revision.revision_version + 1, updated_at: now } });
      await recordAudit(ctx, userId, revision.entity_id, revision.id, "reopen", ["site settings"], now); return null;
    }
    if (revision.revision_state !== "submitted" || args.expectedPublicVersion === undefined || revision.base_public_version !== args.expectedPublicVersion || entity?.record.current_public_version !== args.expectedPublicVersion) throw new ConvexError("settings_changed_reload");
    const validated = validateSiteContent(revision.payload?.content, true); if (!validated.success) throw new ConvexError("site_content_invalid");
    const version = args.expectedPublicVersion + 1; const existing = await getSourceRow(ctx, "site_content", revision.entity_id);
    const contentRow = { id: revision.entity_id, content: validated.data, singleton_key: true, publication_state: "published", is_archived: false, public_version: version, published_at: now, created_at: existing?.record.created_at ?? now, updated_at: now };
    if (existing) await ctx.db.patch(existing._id, { record: contentRow }); else await insertSourceRow(ctx, "site_content", contentRow);
    await patchSourceRow(ctx, "content_entities", revision.entity_id, { ...entity!.record, current_public_version: version, verification_state: "verified", updated_at: now });
    await ctx.db.patch(row._id, { record: { ...revision, revision_state: "published", decision_actor_id: userId, decided_at: now, revision_version: revision.revision_version + 1, updated_at: now } });
    await insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: revision.entity_id, revision_id: revision.id, evidence_kind: "approval", evidence_scope: "site_settings", source_summary: "Administrator publication decision", permission_status: "approved", approved_by: userId, approved_at: now, created_at: now });
    await recordAudit(ctx, userId, revision.entity_id, revision.id, "settings_publish", ["approved site settings"], now); return null;
  },
});
