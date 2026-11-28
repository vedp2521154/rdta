import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const normalized = (value) => typeof value === "string"
  ? value.normalize("NFKC").toLocaleLowerCase("en").replace(/[^\p{L}\p{N}]+/gu, " ").trim()
  : "";

function assertUnique(rows, collection, key, description) {
  const seen = new Map();
  for (const row of rows) {
    const value = key(row);
    if (!value) throw new Error(`${collection}: missing ${description} for ${row.slug ?? "unknown slug"}`);
    if (seen.has(value)) throw new Error(`${collection}: duplicate ${description} in ${seen.get(value)} and ${row.slug}`);
    seen.set(value, row.slug);
  }
}

export function auditPublicContent(archive) {
  if (!archive || archive.formatVersion !== 1) throw new Error("Unsupported public content archive format.");
  const collections = ["clubs", "events", "achievements", "notices", "media"];
  for (const collection of collections) {
    const rows = archive[collection];
    if (!Array.isArray(rows)) throw new Error(`Missing ${collection} collection.`);
    assertUnique(rows, collection, (row) => normalized(row.slug), "slug");
    assertUnique(rows, collection, (row) => normalized(row.name ?? row.title), "name/title");
  }
  const localities = archive.localities;
  if (!Array.isArray(localities)) throw new Error("Missing localities collection.");
  assertUnique(localities, "localities", (row) => normalized(row.slug), "slug");
  const localitySlugs = new Set(localities.map((row) => row.slug));
  for (const club of archive.clubs) {
    if (!localitySlugs.has(club.localitySlug)) throw new Error(`Club ${club.slug} has an unknown locality.`);
  }
  assertUnique(archive.achievements, "achievements", (row) => {
    const event = normalized(row.event_name);
    const date = row.event_date ?? row.event_year;
    const category = normalized(row.category);
    const result = normalized(row.result);
    return event && date && category && result ? `${event}|${date}|${category}|${result}` : "";
  }, "event/date/category/result");
  return Object.fromEntries(collections.map((collection) => [collection, archive[collection].length]));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const path = resolve(process.argv[2] ?? "RDTA_PUBLIC_CONTENT.json");
  const archive = JSON.parse(await readFile(path, "utf8"));
  const counts = auditPublicContent(archive);
  console.log(`Public content audit passed: ${counts.clubs} clubs, ${counts.events} events, ${counts.achievements} achievements, ${counts.notices} notices, ${counts.media} media assets.`);
}
