/* eslint-disable @typescript-eslint/no-explicit-any -- temporary sourceRows compatibility layer. */
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";

export type SourceRow = Record<string, any>;

export async function listSourceRows(ctx: MutationCtx | QueryCtx, table: string): Promise<Array<{ _id: any; record: SourceRow }>> {
  return await ctx.db.query("sourceRows")
    .withIndex("by_source_table", (q) => q.eq("sourceTable", table))
    .take(1000) as Array<{ _id: any; record: SourceRow }>;
}

export async function getSourceRow(ctx: MutationCtx | QueryCtx, table: string, id: string) {
  return await ctx.db.query("sourceRows")
    .withIndex("by_source_table_and_id", (q) => q.eq("sourceTable", table).eq("sourceId", id))
    .unique();
}

export async function insertSourceRow(ctx: MutationCtx, table: string, record: SourceRow) {
  const id = record.id ?? record.asset_id ?? record.auth_user_id;
  if (typeof id !== "string") throw new ConvexError("record_id_required");
  if (await getSourceRow(ctx, table, id)) throw new ConvexError("record_already_exists");
  return await ctx.db.insert("sourceRows", { sourceTable: table, sourceId: id, record });
}

export async function patchSourceRow(ctx: MutationCtx, table: string, id: string, record: SourceRow) {
  const row = await getSourceRow(ctx, table, id);
  if (!row) throw new ConvexError("record_not_found");
  await ctx.db.patch(row._id, { record });
  return record;
}

export async function recordAudit(ctx: MutationCtx, actorId: string, entityId: string | null, revisionId: string | null, action: string, changedFields: unknown, now: string) {
  await insertSourceRow(ctx, "audit_events", {
    id: crypto.randomUUID(),
    actor_id: actorId,
    entity_id: entityId,
    revision_id: revisionId,
    action,
    changed_fields: changedFields,
    occurred_at: now,
  });
}

export async function payloadHash(payload: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function nowIso() {
  return new Date().toISOString();
}

export function expectRevisionVersion(revision: SourceRow, expected: number) {
  if (revision.revision_version !== expected) throw new ConvexError("revision_changed_reload_current_content");
}

export function expectRevision(revision: SourceRow | null | undefined, kind: string) {
  if (!revision || revision.content_kind !== kind) throw new ConvexError("revision_not_found");
  return revision;
}

export function currentEvidenceApproved(evidence: SourceRow[], revision: SourceRow, scope: string) {
  return evidence.some((item) => item.revision_id === revision.id
    && item.evidence_scope === scope
    && item.permission_status === "approved"
    && item.approved_by
    && item.approved_revision_version === revision.revision_version
    && item.approved_payload_hash);
}
