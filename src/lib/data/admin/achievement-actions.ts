"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateAchievement } from "@/lib/domain/achievements";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../convex/_generated/api";
import { invalidatePublicContentCache } from "@/lib/data/public/cache";

type Client = { rpc(name: string, args?: Record<string, unknown>): Promise<{ data: unknown; error: { code?: string } | null }> };
const value = (form: FormData, key: string) => { const raw = form.get(key); return typeof raw === "string" ? raw.trim() : ""; };
const int = (form: FormData, key: string, allowZero = false) => { const n = Number(value(form, key)); return Number.isSafeInteger(n) && (allowZero ? n >= 0 : n > 0) ? n : null; };
function parse(form: FormData) {
  const precision = value(form, "datePrecision");
  const rawYear = value(form, "eventYear");
  const year = rawYear ? Number(rawYear) : null;
  return validateAchievement({
    kind: "achievement", schema_version: 1, title: value(form, "title"), slug: value(form, "slug"), subject_type: value(form, "subjectType"),
    approved_subject_name: value(form, "approvedSubjectName") || null, event_name: value(form, "eventName"), date_precision: precision,
    event_date: precision === "exact" ? value(form, "eventDate") || null : null, event_year: precision === "year_only" && Number.isInteger(year) ? year : null,
    venue: value(form, "venue") || null, category: value(form, "category"), result: value(form, "result"), description: value(form, "description") || null,
    media_id: value(form, "mediaId") || null,
  });
}
async function rpcClient() {
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return {
    async rpc(name: string, args: Record<string, unknown> = {}) {
      try {
        let data: unknown = null;
        if (name === "editor_create_achievement_draft") data = await convex.mutation(api.achievementWrites.createDraft, { entityId: args.p_entity_id as string | null, expectedPublicVersion: args.p_expected_public_version as number | null, payload: args.p_payload });
        else if (name === "editor_save_achievement_draft") data = await convex.mutation(api.achievementWrites.saveDraft, { revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, payload: args.p_payload });
        else if (name === "editor_submit_achievement_revision") data = await convex.mutation(api.achievementWrites.submitDraft, { revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number });
        else if (name === "editor_attach_achievement_evidence") await convex.mutation(api.achievementWrites.revisionOperation, { revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, operation: "attach-evidence", sourceSummary: args.p_source_summary as string, reference: args.p_reference as string | null });
        else if (name === "editor_reopen_achievement_revision") await convex.mutation(api.achievementWrites.revisionOperation, { revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, operation: "reopen" });
        else if (name === "admin_record_achievement_review") await convex.mutation(api.achievementWrites.revisionOperation, { revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, operation: "review", sourceSummary: args.p_source_summary as string, reference: args.p_reference as string | null, verificationStatus: args.p_verification_status as "pending" | "approved" | "denied", permissionStatus: args.p_permission_status as "not_applicable" | "pending" | "approved" | "denied" });
        else if (name === "admin_reject_achievement_revision") await convex.mutation(api.achievementWrites.revisionOperation, { revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, operation: "reject", reason: args.p_reason as string });
        else if (name === "admin_publish_achievement_revision") data = await convex.mutation(api.achievementWrites.publish, { revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, expectedPublicVersion: args.p_expected_public_version as number });
        else if (name === "admin_set_achievement_visibility") await convex.mutation(api.achievementWrites.setVisibility, { entityId: args.p_entity_id as string, expectedPublicVersion: args.p_expected_public_version as number, operation: args.p_operation as "unpublish" | "archive" | "unarchive" });
        else return { data: null, error: { code: "42883" } };
        return { data, error: null };
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        return { data: null, error: { code: message.includes("conflict") || message.includes("changed_reload") ? "40001" : "23514" } };
      }
    },
  } satisfies Client;
  return null;
}
const editPath = (id: string, result: string) => `/admin/achievements/revisions/${encodeURIComponent(id)}?result=${encodeURIComponent(result)}`;
function invalidate(slug = "") { invalidatePublicContentCache(); revalidatePath("/"); revalidatePath("/achievements"); revalidatePath("/achievements/[slug]", "page"); revalidatePath("/sitemap.xml"); if (slug) revalidatePath(`/achievements/${encodeURIComponent(slug)}`); }

export async function createAchievementDraftAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:draft");
  const payload = parse(form); if (!payload.success) redirect("/admin/achievements/new?result=invalid");
  const entityId = value(form, "entityId") || null; const pub = value(form, "publicVersion"); const publicVersion = pub ? Number(pub) : null;
  if (entityId && (!Number.isSafeInteger(publicVersion) || publicVersion === null || publicVersion < 0)) redirect("/admin/achievements/new?result=invalid");
  const client = await rpcClient(); if (!client) redirect("/admin/achievements/new?result=unavailable");
  const { data, error } = await client.rpc("editor_create_achievement_draft", { p_entity_id: entityId, p_expected_public_version: publicVersion, p_payload: payload.data });
  if (error || !data || typeof data !== "object" || typeof (data as Record<string, unknown>).id !== "string") redirect(`/admin/achievements/new?result=${error?.code === "40001" ? "conflict" : "failed"}`);
  const id = (data as Record<string, unknown>).id as string; revalidatePath("/admin/achievements"); redirect(editPath(id, "created"));
}

export async function saveAchievementDraftAction(form: FormData): Promise<never> {
  const id = value(form, "revisionId"); if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/achievements?result=invalid");
  await requireStaffCapability("content:draft"); const expected = int(form, "revisionVersion"); const payload = parse(form);
  if (!expected || !payload.success) redirect(editPath(id, "invalid"));
  const client = await rpcClient(); if (!client) redirect(editPath(id, "unavailable"));
  const { error } = await client.rpc("editor_save_achievement_draft", { p_revision_id: id, p_expected_version: expected, p_payload: payload.data });
  if (error) redirect(editPath(id, error.code === "40001" ? "conflict" : "invalid"));
  revalidatePath(`/admin/achievements/revisions/${id}`); revalidatePath("/admin/achievements"); redirect(editPath(id, "saved"));
}

export async function submitAchievementDraftAction(form: FormData): Promise<never> {
  const id = value(form, "revisionId"); if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/achievements?result=invalid");
  await requireStaffCapability("content:draft"); const expected = int(form, "revisionVersion"); const payload = parse(form);
  if (!expected || !payload.success) redirect(editPath(id, "invalid"));
  const client = await rpcClient(); if (!client) redirect(editPath(id, "unavailable"));
  const saved = await client.rpc("editor_save_achievement_draft", { p_revision_id: id, p_expected_version: expected, p_payload: payload.data });
  if (saved.error || typeof saved.data !== "number") redirect(editPath(id, saved.error?.code === "40001" ? "conflict" : "invalid"));
  const submitted = await client.rpc("editor_submit_achievement_revision", { p_revision_id: id, p_expected_version: saved.data });
  if (submitted.error) redirect(editPath(id, submitted.error.code === "40001" ? "conflict" : "invalid"));
  revalidatePath("/admin/achievements"); revalidatePath(`/admin/achievements/revisions/${id}`); redirect(editPath(id, "submitted"));
}

export async function achievementOperationAction(form: FormData): Promise<never> {
  const id = value(form, "revisionId"); const operation = value(form, "operation");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/achievements?result=invalid");
  const client = await rpcClient(); if (!client) redirect(editPath(id, "unavailable"));
  const expected = int(form, "revisionVersion"); if (!expected) redirect(editPath(id, "invalid"));
  if (operation === "attach-evidence") {
    await requireStaffCapability("content:draft");
    const { error } = await client.rpc("editor_attach_achievement_evidence", { p_revision_id: id, p_expected_version: expected, p_source_summary: value(form, "sourceSummary"), p_reference: value(form, "sourceReference") || null });
    if (error) redirect(editPath(id, error.code === "40001" ? "conflict" : "evidence-failed"));
    revalidatePath(`/admin/achievements/revisions/${id}`); redirect(editPath(id, "evidence-attached"));
  }
  if (operation === "reopen") {
    await requireStaffCapability("content:draft"); const { error } = await client.rpc("editor_reopen_achievement_revision", { p_revision_id: id, p_expected_version: expected });
    if (error) redirect(editPath(id, error.code === "40001" ? "conflict" : "failed")); revalidatePath("/admin/achievements"); redirect(editPath(id, "reopened"));
  }
  await requireStaffCapability("content:publish");
  if (operation === "review") {
    const verification = value(form, "verificationStatus"); const permission = value(form, "permissionStatus");
    if (!["pending", "approved", "denied"].includes(verification) || !["not_applicable", "pending", "approved", "denied"].includes(permission)) redirect(editPath(id, "invalid"));
    const { error } = await client.rpc("admin_record_achievement_review", { p_revision_id: id, p_expected_version: expected, p_source_summary: value(form, "sourceSummary"), p_reference: value(form, "sourceReference") || null, p_verification_status: verification, p_permission_status: permission });
    if (error) redirect(editPath(id, error.code === "40001" ? "conflict" : "review-failed")); revalidatePath(`/admin/achievements/revisions/${id}`); redirect(editPath(id, "reviewed"));
  }
  if (operation === "reject") {
    const { error } = await client.rpc("admin_reject_achievement_revision", { p_revision_id: id, p_expected_version: expected, p_reason: value(form, "reason") });
    if (error) redirect(editPath(id, error.code === "40001" ? "conflict" : "invalid")); revalidatePath("/admin/achievements"); redirect(editPath(id, "rejected"));
  }
  if (operation === "publish") {
    const publicVersion = int(form, "publicVersion", true); if (publicVersion === null) redirect(editPath(id, "invalid"));
    const { data, error } = await client.rpc("admin_publish_achievement_revision", { p_revision_id: id, p_expected_version: expected, p_expected_public_version: publicVersion });
    if (error || !data || typeof data !== "object") redirect(editPath(id, error?.code === "40001" ? "conflict" : error?.code === "23514" ? "approval-required" : "failed"));
    invalidate((data as Record<string, unknown>).slug as string || ""); revalidatePath("/admin/achievements"); redirect(editPath(id, "published"));
  }
  if (["unpublish", "archive", "unarchive"].includes(operation)) {
    const entityId = value(form, "entityId"); const publicVersion = int(form, "publicVersion");
    if (!/^[0-9a-f-]{36}$/i.test(entityId) || !publicVersion) redirect(editPath(id, "invalid"));
    const { error } = await client.rpc("admin_set_achievement_visibility", { p_entity_id: entityId, p_expected_public_version: publicVersion, p_operation: operation });
    if (error) redirect(editPath(id, error.code === "40001" ? "conflict" : "failed")); invalidate(value(form, "slug")); revalidatePath("/admin/achievements"); redirect(editPath(id, operation));
  }
  redirect(editPath(id, "invalid"));
}
