"use server";

import { parseActivityForm } from "@/lib/domain/activity-form";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { validateEventPayload, validateNoticePayload, type EventPayload, type NoticePayload } from "@/lib/domain/events-notices";
import type { ActivityKind } from "@/lib/data/admin/activities";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../convex/_generated/api";
import { invalidatePublicContentCache } from "@/lib/data/public/cache";

type RpcClient = { rpc(name: string, args?: Record<string, unknown>): Promise<{ data: unknown; error: { code?: string; message?: string } | null }> };
const read = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const version = (form: FormData, key: string, zero = false) => { const n = Number(read(form, key)); return Number.isSafeInteger(n) && (zero ? n >= 0 : n > 0) ? n : null; };
function payload(form: FormData, kind: ActivityKind): EventPayload | NoticePayload | null {
  const parsed = parseActivityForm(form, kind);
  return parsed.success ? parsed.data : null;
}
async function getRpcClient() {
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) return {
    async rpc(name: string, args: Record<string, unknown> = {}) {
      try {
        let data: unknown = null;
        const kind = args.p_kind as "event" | "notice";
        if (name === "editor_create_activity_draft") data = await convex.mutation(api.activityWrites.createDraft, { kind, entityId: args.p_entity_id as string | null, expectedPublicVersion: args.p_expected_public_version as number | null, payload: args.p_payload });
        else if (name === "editor_save_activity_draft") data = await convex.mutation(api.activityWrites.saveDraft, { kind, revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, payload: args.p_payload });
        else if (name === "editor_submit_activity_revision") data = await convex.mutation(api.activityWrites.submitDraft, { kind, revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number });
        else if (name === "editor_reopen_activity_revision") await convex.mutation(api.activityWrites.revisionOperation, { kind, revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, operation: "reopen" });
        else if (name === "admin_record_activity_verification") await convex.mutation(api.activityWrites.revisionOperation, { kind, revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, operation: "verify", sourceSummary: args.p_source_summary as string, reference: args.p_reference as string | null, status: args.p_status as "pending" | "approved" | "denied" });
        else if (name === "admin_reject_activity_revision") await convex.mutation(api.activityWrites.revisionOperation, { kind, revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, operation: "reject", reason: args.p_reason as string });
        else if (name === "admin_publish_activity_revision") data = await convex.mutation(api.activityWrites.publish, { kind, revisionId: args.p_revision_id as string, expectedVersion: args.p_expected_version as number, expectedPublicVersion: args.p_expected_public_version as number });
        else if (name === "admin_set_activity_visibility") await convex.mutation(api.activityWrites.setVisibility, { kind, entityId: args.p_entity_id as string, expectedPublicVersion: args.p_expected_public_version as number, operation: args.p_operation as "unpublish" | "archive" | "unarchive" });
        else return { data: null, error: { code: "42883", message: "Unsupported Convex action" } };
        return { data, error: null };
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        return { data: null, error: { code: message.includes("conflict") || message.includes("changed_reload") ? "40001" : "23514", message } };
      }
    },
  } satisfies RpcClient;
  return null;
}
function path(kind: ActivityKind) { return kind === "event" ? "/admin/events" : "/admin/notices"; }
function publicPaths(kind: ActivityKind, slug = "") {
  invalidatePublicContentCache();
  const base = kind === "event" ? "/events" : "/notices";
  revalidatePath("/"); revalidatePath(base); revalidatePath(`${base}/[slug]`, "page"); revalidatePath("/sitemap.xml");
  if (slug) revalidatePath(`${base}/${encodeURIComponent(slug)}`);
}
function resultPath(kind: ActivityKind, id: string, result: string) { return `${path(kind)}/revisions/${encodeURIComponent(id)}?result=${encodeURIComponent(result)}`; }

export async function createActivityDraftAction(form: FormData): Promise<never> {
  const kind = read(form,"kind") as ActivityKind; if (kind !== "event" && kind !== "notice") redirect("/admin/content?result=invalid");
  await requireStaffCapability("content:draft");
  const data = payload(form,kind); if (!data) redirect(`${path(kind)}/new?result=invalid`);
  const entityId = read(form,"entityId") || null; const pub = read(form,"publicVersion"); const publicVersion = pub ? Number(pub) : null;
  if (entityId && (!Number.isSafeInteger(publicVersion) || publicVersion === null || publicVersion < 0)) redirect(`${path(kind)}/new?result=invalid`);
  const client = await getRpcClient(); if (!client) redirect(`${path(kind)}/new?result=unavailable`);
  const { data: output, error } = await client.rpc("editor_create_activity_draft", { p_kind: kind,p_entity_id: entityId,p_expected_public_version: publicVersion,p_payload: data });
  if (error || !output || typeof output !== "object" || typeof (output as Record<string,unknown>).id !== "string") redirect(`${path(kind)}/new?result=${error?.code === "23505" ? "conflict" : "failed"}`);
  const id = (output as Record<string,unknown>).id as string;
  revalidatePath(path(kind)); redirect(resultPath(kind,id,"created"));
}

export async function saveActivityDraftAction(form: FormData): Promise<never> {
  const kind = read(form,"kind") as ActivityKind; const id = read(form,"revisionId");
  if ((kind !== "event" && kind !== "notice") || !/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/content?result=invalid");
  await requireStaffCapability("content:draft"); const expected = version(form,"revisionVersion"); const data = payload(form,kind);
  if (!expected || !data) redirect(resultPath(kind,id,"invalid"));
  const client = await getRpcClient(); if (!client) redirect(resultPath(kind,id,"unavailable"));
  const { error } = await client.rpc("editor_save_activity_draft", { p_kind:kind,p_revision_id:id,p_expected_version:expected,p_payload:data });
  if (error) redirect(resultPath(kind,id,error.code === "40001" ? "conflict" : error.code === "23514" ? "invalid" : "failed"));
  revalidatePath(path(kind)); revalidatePath(`${path(kind)}/revisions/${id}`); revalidatePath(`${path(kind)}/preview/${id}`);
  redirect(resultPath(kind,id,"saved"));
}

export async function submitActivityDraftAction(form: FormData): Promise<never> {
  const kind = read(form,"kind") as ActivityKind; const id = read(form,"revisionId");
  if ((kind !== "event" && kind !== "notice") || !/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/content?result=invalid");
  await requireStaffCapability("content:draft"); const expected = version(form,"revisionVersion"); const data = payload(form,kind);
  const strict = data && (kind === "event" ? validateEventPayload(data,true) : validateNoticePayload(data,true));
  if (!expected || !data || !strict?.success) redirect(resultPath(kind,id,"invalid"));
  const client = await getRpcClient(); if (!client) redirect(resultPath(kind,id,"unavailable"));
  const saved = await client.rpc("editor_save_activity_draft",{p_kind:kind,p_revision_id:id,p_expected_version:expected,p_payload:data});
  if (saved.error || typeof saved.data !== "number") redirect(resultPath(kind,id,saved.error?.code === "40001" ? "conflict" : "invalid"));
  const submitted = await client.rpc("editor_submit_activity_revision",{p_kind:kind,p_revision_id:id,p_expected_version:saved.data});
  if (submitted.error) redirect(resultPath(kind,id,submitted.error.code === "40001" ? "conflict" : "invalid"));
  revalidatePath(path(kind)); revalidatePath(`${path(kind)}/revisions/${id}`); redirect(resultPath(kind,id,"submitted"));
}

export async function activityRevisionOperationAction(form: FormData): Promise<never> {
  const kind = read(form,"kind") as ActivityKind; const id = read(form,"revisionId"); const operation = read(form,"operation");
  if ((kind !== "event" && kind !== "notice") || !/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/content?result=invalid");
  const client = await getRpcClient(); if (!client) redirect(resultPath(kind,id,"unavailable"));
  const expected = version(form,"revisionVersion"); if (!expected) redirect(resultPath(kind,id,"invalid"));
  if (operation === "reopen") {
    await requireStaffCapability("content:draft");
    const { error } = await client.rpc("editor_reopen_activity_revision",{p_kind:kind,p_revision_id:id,p_expected_version:expected});
    if (error) redirect(resultPath(kind,id,error.code === "40001" ? "conflict" : "failed"));
    revalidatePath(path(kind)); redirect(resultPath(kind,id,"reopened"));
  }
  await requireStaffCapability("content:publish");
  if (operation === "verify") {
    const status = read(form,"verificationStatus");
    if (!["pending","approved","denied"].includes(status)) redirect(resultPath(kind,id,"invalid"));
    const {error} = await client.rpc("admin_record_activity_verification",{p_kind:kind,p_revision_id:id,p_expected_version:expected,p_source_summary:read(form,"sourceSummary"),p_reference:read(form,"sourceReference")||null,p_status:status});
    if (error) redirect(resultPath(kind,id,error.code === "40001" ? "conflict" : "failed"));
    revalidatePath(path(kind)); revalidatePath(`${path(kind)}/revisions/${id}`); redirect(resultPath(kind,id,"verified"));
  }
  if (operation === "reject") {
    const { error } = await client.rpc("admin_reject_activity_revision",{p_kind:kind,p_revision_id:id,p_expected_version:expected,p_reason:read(form,"reason")});
    if (error) redirect(resultPath(kind,id,error.code === "40001" ? "conflict" : "failed"));
    revalidatePath(path(kind)); redirect(resultPath(kind,id,"rejected"));
  }
  if (operation === "publish") {
    const publicVersion = version(form,"publicVersion",true); if (publicVersion === null) redirect(resultPath(kind,id,"invalid"));
    const { data,error } = await client.rpc("admin_publish_activity_revision",{p_kind:kind,p_revision_id:id,p_expected_version:expected,p_expected_public_version:publicVersion});
    if (error || !data || typeof data !== "object") redirect(resultPath(kind,id,error?.code === "40001" ? "conflict" : error?.code === "23514" ? "verification-required" : "failed"));
    const slug = typeof (data as Record<string,unknown>).slug === "string" ? (data as Record<string,unknown>).slug as string : "";
    try { publicPaths(kind,slug); revalidatePath(path(kind)); } catch { redirect(resultPath(kind,id,"refresh-pending")); }
    redirect(resultPath(kind,id,"published"));
  }
  redirect(resultPath(kind,id,"invalid"));
}

export async function activityVisibilityAction(form: FormData): Promise<never> {
  const kind = read(form,"kind") as ActivityKind; const id = read(form,"entityId"); const slug = read(form,"slug"); const operation = read(form,"operation");
  if ((kind !== "event" && kind !== "notice") || !/^[0-9a-f-]{36}$/i.test(id) || !["unpublish","archive","unarchive"].includes(operation)) redirect("/admin/content?result=invalid");
  await requireStaffCapability("content:publish"); const expected = version(form,"publicVersion"); if (!expected) redirect(`${path(kind)}?result=invalid`);
  const client = await getRpcClient(); if (!client) redirect(`${path(kind)}?result=unavailable`);
  const {error} = await client.rpc("admin_set_activity_visibility",{p_kind:kind,p_entity_id:id,p_expected_public_version:expected,p_operation:operation});
  if (error) redirect(`${path(kind)}?result=${error.code === "40001" ? "conflict" : "failed"}`);
  try { publicPaths(kind,slug); revalidatePath(path(kind)); } catch { redirect(`${path(kind)}?result=refresh-pending`); }
  redirect(`${path(kind)}?result=${operation}`);
}
