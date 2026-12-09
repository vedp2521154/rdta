/* eslint-disable @typescript-eslint/no-explicit-any -- imported migration rows stay in sourceRows during cutover. */
import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireStaffCapability } from "./staff";
import { nowIso, getSourceRow, insertSourceRow, listSourceRows, patchSourceRow, recordAudit } from "./writeHelpers";

const mime = v.union(v.literal("image/jpeg"), v.literal("image/png"), v.literal("image/webp"));
const category = v.union(v.literal("association"), v.literal("club"), v.literal("event"), v.literal("achievement"), v.literal("general"));
const MAX_BYTES = 6 * 1024 * 1024;

async function storageCopy(ctx: any, bucket: "rdta-media" | "rdta-media-originals", path: string) {
  return await ctx.db.query("storageCopies").withIndex("by_source_bucket_and_name", (q: any) => q.eq("sourceBucket", bucket).eq("sourceName", path)).unique();
}
async function setStorageCopy(ctx: any, bucket: "rdta-media" | "rdta-media-originals", path: string, storageId: any, contentType: string, byteSize: number, sha256: string) {
  const existing = await storageCopy(ctx, bucket, path);
  if (existing) await ctx.db.patch(existing._id, { storageId, contentType, byteSize, sha256 });
  else await ctx.db.insert("storageCopies", { sourceBucket: bucket, sourceName: path, storageId, contentType, byteSize, sha256 });
}

export const registerUpload = mutation({
  args: { requestId: v.string(), title: v.string(), caption: v.string(), altText: v.string(), category, sourceNote: v.string(), mimeType: mime, byteSize: v.number() },
  returns: v.object({ assetId: v.string(), path: v.string(), uploadUrl: v.string() }),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft");
    if (!/^[0-9a-f-]{36}$/i.test(args.requestId) || args.title.trim().length < 1 || args.title.trim().length > 180 || args.caption.trim().length > 1000 || args.altText.trim().length < 1 || args.altText.trim().length > 500 || args.sourceNote.trim().length < 1 || args.sourceNote.trim().length > 1000 || args.byteSize < 1 || args.byteSize > MAX_BYTES) throw new ConvexError("gallery_registration_invalid");
    const rows = (await listSourceRows(ctx, "gallery_uploads")).map(({ record }) => record);
    const existing = rows.find((row) => row.uploader_id === userId && row.request_id === args.requestId);
    if (existing) {
      if (existing.title !== args.title.trim() || existing.caption !== (args.caption.trim() || null) || existing.alt_text !== args.altText.trim() || existing.category !== args.category || existing.source_note !== args.sourceNote.trim() || existing.mime_type !== args.mimeType || existing.byte_size !== args.byteSize || Date.parse(existing.expires_at) <= Date.now()) throw new ConvexError("upload_reservation_expired");
      const url = await ctx.storage.generateUploadUrl();
      return { assetId: existing.asset_id, path: existing.original_path, uploadUrl: url };
    }
    const now = Date.now();
    if (rows.filter((row) => row.uploader_id === userId && Date.parse(row.created_at) > now - 86_400_000).length >= 20) throw new ConvexError("gallery_daily_limit_reached");
    if (rows.filter((row) => row.uploader_id === userId && (row.original_storage_id || Date.parse(row.expires_at) > now)).length >= 50) throw new ConvexError("gallery_storage_limit_reached");
    const assetId = crypto.randomUUID(); const timestamp = new Date(now).toISOString(); const path = `${assetId}/original`;
    await insertSourceRow(ctx, "content_entities", { id: assetId, content_kind: "media_asset", current_public_version: 0, verification_state: "pending", created_at: timestamp, updated_at: timestamp });
    await insertSourceRow(ctx, "gallery_uploads", { asset_id: assetId, uploader_id: userId, request_id: args.requestId, title: args.title.trim(), caption: args.caption.trim() || null, alt_text: args.altText.trim(), category: args.category, source_note: args.sourceNote.trim(), original_path: path, mime_type: args.mimeType, byte_size: args.byteSize, processing_state: "pending", processing_id: null, processing_started_at: null, original_storage_id: null, state: "waiting", created_at: timestamp, expires_at: new Date(now + 30 * 60_000).toISOString() });
    const uploadUrl = await ctx.storage.generateUploadUrl();
    return { assetId, path, uploadUrl };
  },
});

export const confirmUpload = mutation({
  args: { assetId: v.string(), storageId: v.id("_storage") }, returns: v.null(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft"); const row = await getSourceRow(ctx, "gallery_uploads", args.assetId);
    if (!row || row.record.uploader_id !== userId || Date.parse(row.record.expires_at) <= Date.now()) throw new ConvexError("upload_reservation_expired");
    const meta = await ctx.storage.getMetadata(args.storageId);
    if (!meta || meta.size !== row.record.byte_size || meta.contentType !== row.record.mime_type) throw new ConvexError("uploaded_file_mismatch");
    const now = nowIso();
    await patchSourceRow(ctx, "gallery_uploads", args.assetId, { ...row.record, original_storage_id: args.storageId, state: "uploaded", updated_at: now });
    await setStorageCopy(ctx, "rdta-media-originals", row.record.original_path, args.storageId, row.record.mime_type, meta.size, "pending-processing");
    return null;
  },
});

export const myUploads = query({
  args: {}, returns: v.array(v.object({ asset_id: v.string(), title: v.string(), state: v.string() })),
  handler: async (ctx) => {
    const { userId } = await requireStaffCapability(ctx, "content:draft"); const rows = (await listSourceRows(ctx, "gallery_uploads")).map(({ record }) => record).filter((row) => row.uploader_id === userId);
    return rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 20).map((row) => ({ asset_id: row.asset_id, title: row.title, state: row.state ?? row.processing_state }));
  },
});

export const beginProcessing = mutation({
  args: { assetId: v.string() }, returns: v.object({ state: v.string(), processingId: v.optional(v.string()), originalUrl: v.optional(v.string()), mimeType: v.optional(mime), byteSize: v.optional(v.number()) }),
  handler: async (ctx, args) => {
    const { userId, user } = await requireStaffCapability(ctx, "content:draft"); const row = await getSourceRow(ctx, "gallery_uploads", args.assetId);
    if (!row || (row.record.uploader_id !== userId && user.role !== "admin")) return { state: "missing" };
    const data = row.record; if (data.processing_state === "ready") return { state: "ready" }; if (data.processing_state === "rejected") return { state: "rejected" };
    if (!data.original_storage_id || data.expires_at && Date.parse(data.expires_at) <= Date.now()) return { state: "missing" };
    if (data.processing_state === "processing" && Date.parse(data.processing_started_at) > Date.now() - 120_000) return { state: "busy" };
    const otherActive = (await listSourceRows(ctx, "gallery_uploads")).some(({ record }) => record.uploader_id === row.record.uploader_id && record.asset_id !== args.assetId && record.processing_state === "processing" && Date.parse(record.processing_started_at) > Date.now() - 120_000);
    if (otherActive) return { state: "busy" };
    const processingId = crypto.randomUUID(); const now = nowIso();
    await patchSourceRow(ctx, "gallery_uploads", args.assetId, { ...data, processing_state: "processing", state: "processing", processing_id: processingId, processing_started_at: now, updated_at: now });
    const copy = await storageCopy(ctx, "rdta-media-originals", data.original_path);
    const originalUrl = copy ? await ctx.storage.getUrl(copy.storageId) : null;
    if (!originalUrl) throw new ConvexError("gallery_original_missing");
    return { state: "claimed", processingId, originalUrl, mimeType: data.mime_type, byteSize: data.byte_size };
  },
});

export const derivativeUploadTickets = mutation({
  args: { assetId: v.string(), processingId: v.string() }, returns: v.array(v.object({ name: v.string(), uploadUrl: v.string() })),
  handler: async (ctx, args) => {
    const { userId, user } = await requireStaffCapability(ctx, "content:draft"); const row = await getSourceRow(ctx, "gallery_uploads", args.assetId);
    if (!row || row.record.processing_state !== "processing" || row.record.processing_id !== args.processingId || (row.record.uploader_id !== userId && user.role !== "admin")) throw new ConvexError("gallery_processing_changed");
    const tickets = [];
    for (const name of ["small", "medium", "large"]) tickets.push({ name, uploadUrl: await ctx.storage.generateUploadUrl() });
    return tickets;
  },
});

export const finishProcessing = mutation({
  args: { assetId: v.string(), processingId: v.string(), original: v.object({ sha256: v.string(), width: v.number(), height: v.number() }), variants: v.array(v.object({ name: v.string(), storageId: v.id("_storage"), sha256: v.string(), width: v.number(), height: v.number(), size: v.number() })) }, returns: v.boolean(),
  handler: async (ctx, args) => {
    const { userId, user } = await requireStaffCapability(ctx, "content:draft");
    const row = await getSourceRow(ctx, "gallery_uploads", args.assetId); if (!row || row.record.processing_state !== "processing" || row.record.processing_id !== args.processingId) return false;
    if (row.record.uploader_id !== userId && user.role !== "admin") throw new ConvexError("not_authorized_for_gallery_upload");
    if (args.variants.length !== 3 || args.variants.some((item) => !["small", "medium", "large"].includes(item.name) || item.size < 1 || item.size > MAX_BYTES)) throw new ConvexError("processed_variants_invalid");
    const now = nowIso(); const originalPath = row.record.original_path;
    await insertSourceRow(ctx, "media_objects", { id: crypto.randomUUID(), asset_id: args.assetId, object_path: originalPath, object_kind: "original", content_sha256: args.original.sha256, mime_type: row.record.mime_type, byte_size: row.record.byte_size, width: args.original.width, height: args.original.height, processing_state: "ready", created_at: now });
    if (row.record.original_storage_id) await setStorageCopy(ctx, "rdta-media-originals", originalPath, row.record.original_storage_id, row.record.mime_type, row.record.byte_size, args.original.sha256);
    const variants: Record<string, unknown> = {};
    for (const item of args.variants) {
      const path = `${args.assetId}/processed/${args.processingId}/${item.name}.webp`;
      const meta = await ctx.storage.getMetadata(item.storageId); if (!meta || meta.size !== item.size || meta.contentType !== "image/webp") throw new ConvexError("processed_file_missing");
      await insertSourceRow(ctx, "media_objects", { id: crypto.randomUUID(), asset_id: args.assetId, object_path: path, object_kind: "derivative", content_sha256: item.sha256, mime_type: "image/webp", byte_size: item.size, width: item.width, height: item.height, processing_state: "ready", created_at: now });
      await setStorageCopy(ctx, "rdta-media", path, item.storageId, "image/webp", item.size, item.sha256); variants[item.name] = { sha256: item.sha256, width: item.width, height: item.height, size: item.size };
    }
    await patchSourceRow(ctx, "gallery_uploads", args.assetId, { ...row.record, processing_state: "ready", state: "ready", variant_details: variants, original_sha256: args.original.sha256, original_width: args.original.width, original_height: args.original.height, updated_at: now });
    return true;
  },
});

export const failProcessing = mutation({
  args: { assetId: v.string(), processingId: v.string(), rejected: v.boolean() }, returns: v.boolean(),
  handler: async (ctx, args) => {
    const { userId, user } = await requireStaffCapability(ctx, "content:draft");
    const row = await getSourceRow(ctx, "gallery_uploads", args.assetId); if (!row || row.record.processing_id !== args.processingId || row.record.processing_state !== "processing") return false;
    if (row.record.uploader_id !== userId && user.role !== "admin") throw new ConvexError("not_authorized_for_gallery_upload");
    await patchSourceRow(ctx, "gallery_uploads", args.assetId, { ...row.record, processing_state: args.rejected ? "rejected" : "failed", state: args.rejected ? "rejected" : "failed", updated_at: nowIso() }); return true;
  },
});

export const listForReview = query({
  args: { status: v.union(v.literal("ready"), v.literal("published")), page: v.number() },
  returns: v.array(v.any()),
  handler: async (ctx, args) => {
    await requireStaffCapability(ctx, "content:publish"); if (!Number.isInteger(args.page) || args.page < 1 || args.page > 10000) throw new ConvexError("invalid_page");
    const [uploads, assets] = await Promise.all([listSourceRows(ctx, "gallery_uploads"), listSourceRows(ctx, "media_assets")]);
    const assetMap = new Map(assets.map(({ record }) => [record.id, record]));
    const uploadMap = new Map(uploads.map(({ record }) => [record.asset_id, record]));
    const start = (args.page - 1) * 25;
    if (args.status === "ready") {
      return uploads.map(({ record }) => record).filter((row) => row.processing_state === "ready" && !assetMap.has(row.asset_id))
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(start, start + 26).map((row) => ({
          asset_id: row.asset_id, processing_id: row.processing_id, public_version: null, gallery_hidden: false,
          title: row.title, caption: row.caption, alt_text: row.alt_text, category: row.category, source_note: row.source_note,
        }));
    }
    return assets.map(({ record }) => record)
      .filter((asset) => asset.publication_state === "published" && !asset.is_archived && asset.available_variants?.includes("medium") && Number.isInteger(asset.public_version) && asset.public_version > 0)
      .sort((a, b) => String(b.published_at ?? b.updated_at ?? "").localeCompare(String(a.published_at ?? a.updated_at ?? "")) || a.id.localeCompare(b.id))
      .slice(start, start + 26)
      .map((asset) => {
        const upload = uploadMap.get(asset.id);
        return {
          asset_id: asset.id, processing_id: upload?.processing_id ?? null, public_version: asset.public_version,
          gallery_hidden: asset.gallery_hidden === true, title: typeof asset.title === "string" ? asset.title : "Untitled photo",
          caption: typeof asset.caption === "string" ? asset.caption : null, alt_text: typeof asset.alt_text === "string" ? asset.alt_text : "",
          category: typeof asset.category === "string" ? asset.category : "general", source_note: typeof upload?.source_note === "string" ? upload.source_note : null,
        };
      });
  },
});

export const approve = mutation({
  args: { assetId: v.string(), processingId: v.string(), permissionNote: v.string() }, returns: v.boolean(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:publish"); const note = args.permissionNote.trim(); if (!note || note.length > 1000) throw new ConvexError("permission_note_required");
    const upload = await getSourceRow(ctx, "gallery_uploads", args.assetId); if (!upload || upload.record.processing_state !== "ready" || upload.record.processing_id !== args.processingId || await getSourceRow(ctx, "media_assets", args.assetId)) return false;
    const variants = ["small", "medium", "large"]; const hashMap: Record<string, string> = {};
    for (const name of variants) { const path = `${args.assetId}/processed/${args.processingId}/${name}.webp`; const object = (await listSourceRows(ctx, "media_objects")).find(({ record }) => record.object_path === path && record.object_kind === "derivative" && record.processing_state === "ready"); const copy = await storageCopy(ctx, "rdta-media", path); if (!object || !copy) return false; hashMap[name] = object.record.content_sha256; }
    const now = nowIso(); const id = crypto.randomUUID(); const titleSlug = `photo-${args.assetId}`;
    const payload = { kind: "media_asset", schema_version: 1, slug: titleSlug, title: upload.record.title, caption: upload.record.caption, alt_text: upload.record.alt_text, is_decorative: false, category: upload.record.category, image_date: null, available_variants: variants };
    await insertSourceRow(ctx, "content_revisions", { id, entity_id: args.assetId, content_kind: "media_asset", schema_version: 1, payload, base_public_version: 0, revision_number: 1, revision_state: "published", author_id: upload.record.uploader_id, decision_actor_id: userId, submitted_at: now, decided_at: now, created_at: now, updated_at: now, revision_version: 1 });
    await insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: args.assetId, revision_id: id, evidence_kind: "source", source_summary: upload.record.source_note, permission_status: null, created_at: now });
    await insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: args.assetId, revision_id: id, evidence_kind: "permission", source_summary: note, permission_status: "approved", approved_by: userId, approved_at: now, created_at: now });
    await insertSourceRow(ctx, "publication_bindings", { id: `${args.assetId}:1`, asset_id: args.assetId, public_version: 1, processing_id: args.processingId, variant_hashes: hashMap, created_at: now });
    await insertSourceRow(ctx, "media_assets", { id: args.assetId, slug: titleSlug, title: upload.record.title, caption: upload.record.caption, alt_text: upload.record.alt_text, is_decorative: false, category: upload.record.category, image_date: null, available_variants: variants, publication_state: "published", is_archived: false, gallery_hidden: false, public_version: 1, published_at: now, created_at: now, updated_at: now });
    const entity = await getSourceRow(ctx, "content_entities", args.assetId); if (entity) await patchSourceRow(ctx, "content_entities", args.assetId, { ...entity.record, current_public_version: 1, verification_state: "verified", updated_at: now });
    await recordAudit(ctx, userId, args.assetId, id, "publish", { public_version: 1, processing_id: args.processingId }, now); return true;
  },
});

export const setGalleryVisibility = mutation({
  args: { assetId: v.string(), publicVersion: v.number(), visible: v.boolean(), reason: v.string() }, returns: v.boolean(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:publish");
    const reason = args.reason.trim();
    if (!reason || reason.length > 1000) throw new ConvexError("gallery_visibility_reason_required");
    const asset = await getSourceRow(ctx, "media_assets", args.assetId);
    if (!asset || asset.record.publication_state !== "published" || asset.record.is_archived || asset.record.public_version !== args.publicVersion) return false;
    const galleryHidden = !args.visible;
    if ((asset.record.gallery_hidden === true) === galleryHidden) return true;
    const now = nowIso();
    await patchSourceRow(ctx, "media_assets", args.assetId, { ...asset.record, gallery_hidden: galleryHidden, updated_at: now });
    await recordAudit(ctx, userId, args.assetId, null, args.visible ? "gallery_show" : "gallery_hide", { gallery_hidden: galleryHidden, reason }, now);
    return true;
  },
});

export const withdraw = mutation({
  args: { assetId: v.string(), publicVersion: v.number(), reason: v.string() }, returns: v.boolean(),
  handler: async (ctx, args) => {
    const { userId } = await requireStaffCapability(ctx, "content:publish"); const reason = args.reason.trim(); if (!reason || reason.length > 1000) throw new ConvexError("withdrawal_reason_required");
    const asset = await getSourceRow(ctx, "media_assets", args.assetId); if (!asset || asset.record.publication_state !== "published" || asset.record.is_archived || asset.record.public_version !== args.publicVersion) return false;
    const now = nowIso(); await patchSourceRow(ctx, "media_assets", args.assetId, { ...asset.record, publication_state: "unpublished", is_archived: true, published_at: null, public_version: args.publicVersion + 1, updated_at: now });
    const entity = await getSourceRow(ctx, "content_entities", args.assetId); if (entity) await patchSourceRow(ctx, "content_entities", args.assetId, { ...entity.record, current_public_version: args.publicVersion + 1, updated_at: now });
    const revision = (await listSourceRows(ctx, "content_revisions")).map(({ record }) => record).find((row) => row.entity_id === args.assetId && row.revision_number === args.publicVersion && row.revision_state === "published");
    const clubs = (await listSourceRows(ctx, "clubs")).filter(({ record }) => record.cover_media_id === args.assetId).length;
    const events = (await listSourceRows(ctx, "events")).filter(({ record }) => record.cover_media_id === args.assetId).length;
    const achievements = (await listSourceRows(ctx, "achievements")).filter(({ record }) => record.media_id === args.assetId).length;
    await insertSourceRow(ctx, "content_evidence", { id: crypto.randomUUID(), entity_id: args.assetId, revision_id: revision?.id ?? null, evidence_kind: "permission", source_summary: reason, permission_status: "withdrawn", approved_by: userId, approved_at: now, created_at: now });
    await recordAudit(ctx, userId, args.assetId, revision?.id ?? null, "withdraw", { public_version: args.publicVersion, dependent_records: { clubs, events, achievements } }, now); return true;
  },
});

export const previewUrl = query({
  args: { assetId: v.string() }, returns: v.union(v.null(), v.string()),
  handler: async (ctx, args) => {
    const { userId, user } = await requireStaffCapability(ctx, "content:draft"); const upload = await getSourceRow(ctx, "gallery_uploads", args.assetId);
    if (!upload || upload.record.processing_state !== "ready" || (upload.record.uploader_id !== userId && user.role !== "admin")) return null;
    const path = `${args.assetId}/processed/${upload.record.processing_id}/medium.webp`; const copy = await storageCopy(ctx, "rdta-media", path); return copy ? await ctx.storage.getUrl(copy.storageId) : null;
  },
});
