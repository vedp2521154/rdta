"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { parseSchedule, validateClubPayload, type ClubRevisionPayload } from "@/lib/domain/club-revisions";
import { normalizePhoneInput } from "@/lib/domain/site-settings";
import { validateSiteContent, type SiteContent } from "@/lib/domain/site-settings";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { invalidatePublicContentCache } from "@/lib/data/public/cache";

type RpcResult = { data: unknown; error: { message?: string; code?: string } | null };
type RpcClient = { rpc(name: string, args?: Record<string, unknown>): Promise<RpcResult> };

function value(form: FormData, key: string) {
  const raw = form.get(key);
  return typeof raw === "string" ? raw : "";
}

function formPayload(form: FormData): ClubRevisionPayload | null {
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
  const rawSchedule: Record<string, string[]> = {};
  let hasSchedule = false;
  for (const day of days) {
    const raw = value(form, `schedule_${day}`).trim();
    if (!raw) continue;
    hasSchedule = true;
    rawSchedule[day] = raw.split(",").map((item) => item.trim()).filter(Boolean);
  }
  const note = value(form, "schedule_note").trim();
  if (note) { rawSchedule.note = [note] as unknown as string[]; hasSchedule = true; }
  let schedule: ReturnType<typeof parseSchedule> = null;
  if (hasSchedule) {
    const candidate = Object.fromEntries(Object.entries(rawSchedule).map(([key, vals]) => [key, key === "note" ? vals[0] : vals]));
    schedule = parseSchedule(candidate);
    if (!schedule) return null;
  }
  const phone = normalizePhoneInput(value(form, "phone"));
  const whatsapp = normalizePhoneInput(value(form, "whatsapp"));
  const parsed = validateClubPayload({
    kind: "club", schema_version: 1,
    name: value(form, "name"), slug: value(form, "slug"), locality_id: value(form, "localityId"),
    address: value(form, "address"), phone_e164: phone, whatsapp_e164: whatsapp,
    email_public: value(form, "email"), directions_url: value(form, "directions"), description: value(form, "description"),
    joining_instructions: value(form, "joining"), schedule, eligibility_text: value(form, "eligibility"),
    coach_summary: value(form, "coachSummary"), cover_media_id: value(form, "coverMediaId"),
    club_state: value(form, "clubState"), last_verified_on: value(form, "verifiedOn"),
  });
  return parsed.success ? parsed.data : null;
}

function expectedVersion(form: FormData, key = "revisionVersion", allowZero = false) {
  const parsed = Number(value(form, key));
  return Number.isSafeInteger(parsed) && (allowZero ? parsed >= 0 : parsed > 0) ? parsed : null;
}

async function rpc() {
  const client = await getSupabaseServerClient();
  return client ? client as unknown as RpcClient : null;
}

function refreshPublic(slug: string, oldSlug?: string | null) {
  invalidatePublicContentCache();
  revalidatePath("/");
  revalidatePath("/clubs");
  revalidatePath("/clubs/[slug]", "page");
  if (slug) revalidatePath(`/clubs/${encodeURIComponent(slug)}`);
  if (oldSlug && oldSlug !== slug) revalidatePath(`/clubs/${encodeURIComponent(oldSlug)}`);
  revalidatePath("/sitemap.xml");
}

function refreshSiteContent() {
  invalidatePublicContentCache();
  revalidatePath("/"); revalidatePath("/about"); revalidatePath("/contact"); revalidatePath("/privacy");
  revalidatePath("/clubs/[slug]", "page"); revalidatePath("/sitemap.xml");
}

export async function createClubDraftAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:draft");
  const payload = formPayload(form);
  if (!payload) redirect("/admin/content/clubs/new?result=invalid");
  const entityId = value(form, "entityId") || null;
  const baseVersionRaw = value(form, "publicVersion");
  const baseVersion = baseVersionRaw === "" ? null : Number(baseVersionRaw);
  if ((entityId && (!Number.isSafeInteger(baseVersion) || baseVersion === null || baseVersion < 0)) || (!entityId && baseVersion !== null)) redirect("/admin/content/clubs/new?result=invalid");
  const factOwner = value(form, "factOwner").trim();
  const client = await rpc();
  if (!client) redirect("/admin/content/clubs/new?result=unavailable");
  const { data, error } = await client.rpc("editor_create_club_draft", { p_entity_id: entityId, p_payload: payload, p_fact_owner: factOwner, p_expected_public_version: baseVersion });
  if (error || !data || typeof data !== "object" || typeof (data as Record<string, unknown>).id !== "string") {
    redirect(`/admin/content/clubs/new?result=${error?.code === "23505" ? "conflict" : error ? "failed" : "unavailable"}`);
  }
  const id = (data as Record<string, unknown>).id as string;
  revalidatePath("/admin/content");
  redirect(`/admin/content/revisions/${id}?result=created`);
}

export async function saveClubDraftAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:draft");
  const id = value(form, "revisionId");
  const version = expectedVersion(form);
  const payload = formPayload(form);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !version || !payload) redirect(`/admin/content/revisions/${encodeURIComponent(id)}?result=invalid`);
  const client = await rpc();
  if (!client) redirect(`/admin/content/revisions/${id}?result=unavailable`);
  const { data, error } = await client.rpc("editor_save_club_draft", { p_revision_id: id, p_expected_version: version, p_payload: payload, p_fact_owner: value(form, "factOwner") });
  if (error || typeof data !== "number") redirect(`/admin/content/revisions/${id}?result=${error?.code === "40001" ? "conflict" : "failed"}`);
  revalidatePath("/admin/content"); revalidatePath(`/admin/content/revisions/${id}`); revalidatePath(`/admin/content/preview/${id}`);
  redirect(`/admin/content/revisions/${id}?result=saved`);
}

export async function submitClubDraftAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:draft");
  const id = value(form, "revisionId");
  const version = expectedVersion(form);
  const payload = formPayload(form);
  const checked = payload && validateClubPayload(payload, true);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !version || !checked?.success) redirect(`/admin/content/revisions/${encodeURIComponent(id)}?result=invalid`);
  const client = await rpc();
  if (!client) redirect(`/admin/content/revisions/${id}?result=unavailable`);
  const { error: saveError, data: savedVersion } = await client.rpc("editor_save_club_draft", { p_revision_id: id, p_expected_version: version, p_payload: payload, p_fact_owner: value(form, "factOwner").trim() || null });
  if (saveError || typeof savedVersion !== "number") redirect(`/admin/content/revisions/${id}?result=${saveError?.code === "40001" ? "conflict" : "invalid"}`);
  const { error } = await client.rpc("editor_submit_club_revision", { p_revision_id: id, p_expected_version: savedVersion });
  if (error) redirect(`/admin/content/revisions/${id}?result=${error.code === "40001" ? "conflict" : "invalid"}`);
  revalidatePath("/admin/content"); revalidatePath(`/admin/content/revisions/${id}`);
  redirect(`/admin/content/revisions/${id}?result=submitted`);
}

export async function reopenClubRevisionAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:draft");
  const id = value(form, "revisionId"); const version = expectedVersion(form);
  if (!version) redirect(`/admin/content/revisions/${encodeURIComponent(id)}?result=invalid`);
  const client = await rpc();
  if (!client) redirect(`/admin/content/revisions/${id}?result=unavailable`);
  const { error } = await client.rpc("editor_reopen_club_revision", { p_revision_id: id, p_expected_version: version });
  if (error) redirect(`/admin/content/revisions/${id}?result=${error.code === "40001" ? "conflict" : "failed"}`);
  revalidatePath("/admin/content"); revalidatePath(`/admin/content/revisions/${id}`);
  redirect(`/admin/content/revisions/${id}?result=reopened`);
}

export async function verifyClubRevisionAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:publish");
  const id = value(form, "revisionId"); const version = expectedVersion(form);
  if (!version) redirect(`/admin/content/revisions/${encodeURIComponent(id)}?result=invalid`);
  const client = await rpc();
  if (!client) redirect(`/admin/content/revisions/${id}?result=unavailable`);
  const { error } = await client.rpc("admin_record_club_review", {
    p_revision_id: id, p_expected_version: version, p_fact_owner: value(form, "factOwner"),
    p_source_summary: value(form, "sourceSummary"), p_reference: value(form, "reference") || null,
    p_contact_permission: value(form, "contactPermission"), p_location_permission: value(form, "locationPermission"),
    p_notes: value(form, "reviewNotes") || null,
  });
  if (error) redirect(`/admin/content/revisions/${id}?result=${error.code === "40001" ? "conflict" : "failed"}`);
  revalidatePath("/admin/content"); revalidatePath(`/admin/content/revisions/${id}`);
  redirect(`/admin/content/revisions/${id}?result=verified`);
}

export async function rejectClubRevisionAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:publish");
  const id = value(form, "revisionId"); const version = expectedVersion(form);
  if (!version) redirect(`/admin/content/revisions/${encodeURIComponent(id)}?result=invalid`);
  const client = await rpc();
  if (!client) redirect(`/admin/content/revisions/${id}?result=unavailable`);
  const { error } = await client.rpc("admin_reject_club_revision", { p_revision_id: id, p_expected_version: version, p_reason: value(form, "reason") });
  if (error) redirect(`/admin/content/revisions/${id}?result=${error.code === "40001" ? "conflict" : "failed"}`);
  revalidatePath("/admin/content"); revalidatePath(`/admin/content/revisions/${id}`);
  redirect(`/admin/content/revisions/${id}?result=rejected`);
}

export async function publishClubRevisionAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:publish");
  const id = value(form, "revisionId"); const version = expectedVersion(form); const publicVersion = expectedVersion(form, "publicVersion", true);
  if (!version || publicVersion === null) redirect(`/admin/content/revisions/${encodeURIComponent(id)}?result=invalid`);
  const client = await rpc();
  if (!client) redirect(`/admin/content/revisions/${id}?result=unavailable`);
  const { data, error } = await client.rpc("admin_publish_club_revision", { p_revision_id: id, p_expected_version: version, p_expected_public_version: publicVersion });
  if (error || !data || typeof data !== "object") redirect(`/admin/content/revisions/${id}?result=${error?.code === "40001" ? "conflict" : "failed"}`);
  const result = data as { slug?: unknown; old_slug?: unknown };
  const slug = typeof result.slug === "string" ? result.slug : "";
  const oldSlug = typeof result.old_slug === "string" ? result.old_slug : null;
  try { refreshPublic(slug, oldSlug); revalidatePath("/admin/content"); }
  catch { console.error("rdta_public_refresh_failed", { route: "/clubs", contentKind: "club" }); redirect(`/admin/content/revisions/${id}?result=refresh-pending`); }
  redirect(`/admin/content/revisions/${id}?result=published`);
}

export async function changeClubVisibilityAction(form: FormData): Promise<never> {
  await requireStaffCapability("content:publish");
  const entityId = value(form, "entityId"); const version = expectedVersion(form, "publicVersion"); const operation = value(form, "operation");
  if (!version || !/^[0-9a-f-]{36}$/i.test(entityId) || !["unpublish", "archive", "unarchive"].includes(operation)) redirect("/admin/clubs?result=invalid");
  const client = await rpc();
  if (!client) redirect("/admin/clubs?result=unavailable");
  const { data, error } = await client.rpc("admin_set_club_visibility", { p_entity_id: entityId, p_expected_public_version: version, p_operation: operation });
  if (error || !data || typeof data !== "object") redirect(`/admin/clubs?result=${error?.code === "40001" ? "conflict" : "failed"}`);
  const slug = typeof (data as Record<string, unknown>).slug === "string" ? (data as Record<string, string>).slug : "";
  try { refreshPublic(slug); revalidatePath("/admin/clubs"); revalidatePath("/admin/content"); }
  catch { console.error("rdta_public_refresh_failed", { route: "/clubs", contentKind: "club" }); redirect("/admin/clubs?result=refresh-pending"); }
  redirect(`/admin/clubs?result=${operation === "archive" ? "archived" : operation === "unarchive" ? "unarchived" : "unpublished"}`);
}

export async function saveLocalityAction(form: FormData): Promise<never> {
  await requireStaffCapability("settings:manage");
  const id = value(form, "id") || null;
  const updatedAt = value(form, "updatedAt") || null;
  const enabled = value(form, "enabled") === "true";
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/localities?result=invalid");
  if (id && !updatedAt) redirect("/admin/localities?result=invalid");
  const client = await rpc();
  if (!client) redirect("/admin/localities?result=unavailable");
  const { error } = await client.rpc("admin_save_locality", { p_id: id, p_expected_updated_at: updatedAt, p_label: value(form, "label"), p_enabled: enabled });
  if (error) redirect(`/admin/localities?result=${error.code === "40001" ? "conflict" : error.code === "23505" ? "duplicate" : "failed"}`);
  invalidatePublicContentCache();
  revalidatePath("/clubs"); revalidatePath("/clubs/[slug]", "page"); revalidatePath("/"); revalidatePath("/admin/localities"); revalidatePath("/admin/clubs");
  redirect("/admin/localities?result=saved");
}

function siteContentFromForm(form: FormData): SiteContent | null {
  const result = validateSiteContent({
    association_name: value(form, "association_name"), mission: value(form, "mission"), about: value(form, "about"),
    history: value(form, "history"), affiliation_wording: value(form, "affiliation_wording"), public_contact: value(form, "public_contact"),
    phone_e164: normalizePhoneInput(value(form, "phone_e164")), whatsapp_e164: normalizePhoneInput(value(form, "whatsapp_e164")),
    public_phone_numbers: value(form,"public_phone_numbers").split(/[\s,]+/).map(normalizePhoneInput).filter(Boolean),
    directions_url: value(form,"directions_url"),
    public_email: value(form, "public_email"), public_address: value(form, "public_address"), privacy_contact: value(form, "privacy_contact"),
    privacy_text: value(form, "privacy_text"), privacy_version: value(form, "privacy_version"),
    social_links: { website: value(form, "social_website"), facebook: value(form, "social_facebook"), instagram: value(form, "social_instagram"), youtube: value(form, "social_youtube") },
    brand_references: { logo_asset_id: value(form, "logo_asset_id") },
  });
  return result.success ? result.data : null;
}

export async function createSiteSettingsDraftAction(): Promise<never> {
  await requireStaffCapability("settings:manage");
  const client = await rpc();
  if (!client) redirect("/admin/settings?result=unavailable");
  const { data, error } = await client.rpc("admin_create_site_settings_draft", {});
  const id = data && typeof data === "object" ? (data as Record<string, unknown>).id : null;
  if (error || typeof id !== "string") redirect("/admin/settings?result=failed");
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?revision=${encodeURIComponent(id)}&result=created`);
}

function siteRevisionInput(form: FormData) {
  const id = value(form, "revisionId");
  const version = expectedVersion(form);
  const publicVersion = expectedVersion(form, "publicVersion", true);
  const content = siteContentFromForm(form);
  if (!/^[0-9a-f-]{36}$/i.test(id) || version === null || publicVersion === null || !content) return null;
  return { id, version, publicVersion, content };
}

export async function saveSiteSettingsDraftAction(form: FormData): Promise<never> {
  await requireStaffCapability("settings:manage");
  const current = siteRevisionInput(form);
  if (!current) redirect("/admin/settings?result=invalid");
  const client = await rpc();
  if (!client) redirect("/admin/settings?result=unavailable");
  const { data, error } = await client.rpc("admin_save_site_settings_draft", { p_revision_id: current.id, p_expected_version: current.version, p_expected_public_version: current.publicVersion, p_content: current.content });
  if (error || typeof data !== "number") redirect(`/admin/settings?revision=${current.id}&result=${error?.code === "40001" ? "conflict" : "failed"}`);
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?revision=${current.id}&result=saved`);
}

export async function submitSiteSettingsDraftAction(form: FormData): Promise<never> {
  await requireStaffCapability("settings:manage");
  const current = siteRevisionInput(form);
  const strict = current && validateSiteContent(current.content, true);
  if (!current || !strict?.success) redirect(`/admin/settings?revision=${current?.id ?? ""}&result=invalid`);
  const client = await rpc();
  if (!client) redirect(`/admin/settings?revision=${current.id}&result=unavailable`);
  const saved = await client.rpc("admin_save_site_settings_draft", { p_revision_id: current.id, p_expected_version: current.version, p_expected_public_version: current.publicVersion, p_content: current.content });
  if (saved.error || typeof saved.data !== "number") redirect(`/admin/settings?revision=${current.id}&result=${saved.error?.code === "40001" ? "conflict" : "invalid"}`);
  const submitted = await client.rpc("admin_submit_site_settings_draft", { p_revision_id: current.id, p_expected_version: saved.data, p_expected_public_version: current.publicVersion });
  if (submitted.error) redirect(`/admin/settings?revision=${current.id}&result=${submitted.error.code === "40001" ? "conflict" : "invalid"}`);
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?revision=${current.id}&result=submitted`);
}

export async function publishSiteSettingsAction(form: FormData): Promise<never> {
  await requireStaffCapability("settings:manage");
  const id = value(form, "revisionId"); const version = expectedVersion(form); const publicVersion = expectedVersion(form, "publicVersion", true);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !version || publicVersion === null) redirect("/admin/settings?result=invalid");
  const client = await rpc();
  if (!client) redirect(`/admin/settings?revision=${id}&result=unavailable`);
  const { error } = await client.rpc("admin_publish_site_settings_revision", { p_revision_id: id, p_expected_version: version, p_expected_public_version: publicVersion });
  if (error) redirect(`/admin/settings?revision=${id}&result=${error.code === "40001" ? "conflict" : "failed"}`);
  try { refreshSiteContent(); revalidatePath("/admin/settings"); }
  catch { console.error("rdta_public_refresh_failed", { route: "/", contentKind: "site_content" }); redirect(`/admin/settings?revision=${id}&result=refresh-pending`); }
  redirect("/admin/settings?result=published");
}

export async function reopenSiteSettingsAction(form: FormData): Promise<never> {
  await requireStaffCapability("settings:manage");
  const id = value(form, "revisionId"); const version = expectedVersion(form);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !version) redirect("/admin/settings?result=invalid");
  const client = await rpc();
  if (!client) redirect(`/admin/settings?revision=${id}&result=unavailable`);
  const { error } = await client.rpc("admin_reopen_site_settings_draft", { p_revision_id: id, p_expected_version: version });
  if (error) redirect(`/admin/settings?revision=${id}&result=${error.code === "40001" ? "conflict" : "failed"}`);
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?revision=${id}&result=reopened`);
}
