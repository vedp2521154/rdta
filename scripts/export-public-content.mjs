import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { auditPublicContent } from "./audit-public-content.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Set the public Supabase URL and publishable key in the local environment.");

const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const fields = {
  clubs: ["slug", "name", "address", "phone_e164", "whatsapp_e164", "email_public", "directions_url", "description", "joining_instructions", "schedule", "eligibility_text", "coach_summary", "club_state", "last_verified_on"],
  events: ["slug", "title", "summary", "body", "event_type", "date_mode", "starts_at", "ends_at", "start_on", "end_on", "timezone", "venue", "address", "directions_url", "eligibility_text", "public_contact", "event_state", "status_note", "registration_enabled", "registration_url", "registration_instructions", "registration_deadline_at"],
  achievements: ["slug", "title", "subject_type", "approved_subject_name", "event_name", "date_precision", "event_date", "event_year", "venue", "category", "result", "description"],
  notices: ["slug", "title", "category", "summary", "body", "issued_on", "response_deadline_at", "visibility_expires_at", "official_links"],
  media: ["slug", "title", "caption", "alt_text", "is_decorative", "category", "image_date"],
};

async function published(table, selectedFields) {
  const { data, error } = await client.from(table).select(selectedFields.join(","))
    .eq("publication_state", "published").eq("is_archived", false).order("slug");
  if (error || !data) throw new Error(`Could not read published ${table}: ${error?.message ?? "empty response"}`);
  return data.map((row) => Object.fromEntries(selectedFields.map((field) => [field, row[field]])));
}

const [settings, localities, clubRows, events, achievements, notices, media] = await Promise.all([
  client.from("site_content").select("content").eq("publication_state", "published").eq("is_archived", false).maybeSingle(),
  client.from("localities").select("id,label,slug").eq("enabled", true).order("slug"),
  client.from("clubs").select([...fields.clubs, "locality_id"].join(","))
    .eq("publication_state", "published").eq("is_archived", false).order("slug"),
  published("events", fields.events),
  published("achievements", fields.achievements),
  published("notices", fields.notices),
  published("media_assets", fields.media),
]);
if (settings.error || !settings.data?.content) throw new Error(`Could not read public settings: ${settings.error?.message ?? "no record"}`);
if (localities.error || !localities.data) throw new Error(`Could not read localities: ${localities.error?.message ?? "empty response"}`);
if (clubRows.error || !clubRows.data) throw new Error(`Could not read clubs: ${clubRows.error?.message ?? "empty response"}`);

const localitySlugs = new Map(localities.data.map((row) => [row.id, row.slug]));
const clubs = clubRows.data.map((row) => {
  const localitySlug = localitySlugs.get(row.locality_id);
  if (!localitySlug) throw new Error(`Published club ${row.slug} has no enabled locality.`);
  return { ...Object.fromEntries(fields.clubs.map((field) => [field, row[field]])), localitySlug };
});

const archive = {
  formatVersion: 1,
  exportedAt: new Date().toISOString(),
  scope: "Published public content from the RDTA development website",
  siteSettings: settings.data.content,
  localities: localities.data.map(({ label, slug }) => ({ label, slug })),
  clubs,
  events,
  achievements,
  notices,
  media,
};
auditPublicContent(archive);
const path = resolve("RDTA_PUBLIC_CONTENT.json");
await writeFile(path, `${JSON.stringify(archive, null, 2)}\n`, "utf8");
console.log(`Exported public content: ${clubs.length} clubs, ${events.length} events, ${achievements.length} achievements, ${notices.length} notices, ${media.length} media assets.`);
