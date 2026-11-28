export const CLUB_DIRECTORY_PAGE_SIZE = 24;
export const CLUB_DIRECTORY_MAX_PAGE = 100_000;

export type SearchParam = string | string[] | undefined;

export type DirectoryFilters = {
  query: string;
  locality: string;
  page: number;
  malformed: boolean;
};

function one(value: SearchParam): string | null {
  return typeof value === "string" ? value : null;
}

export function normalizeClubSearch(value: SearchParam): string {
  const raw = one(value)?.trim() ?? "";
  return Array.from(raw).slice(0, 100).join("");
}

export function normalizeClubDirectoryFilters(
  params: Record<string, SearchParam>,
): DirectoryFilters {
  const rawQuery = one(params.q);
  const rawLocality = one(params.locality);
  const rawPage = one(params.page);
  const query = normalizeClubSearch(params.q);
  const trimmedLocality = rawLocality?.trim() ?? "";
  const localityIsValid = trimmedLocality === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(trimmedLocality);
  const pageIsValid = rawPage === null || /^[0-9]+$/.test(rawPage);
  const parsedPage = pageIsValid && rawPage !== null ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(parsedPage)
    ? Math.max(1, Math.min(parsedPage, CLUB_DIRECTORY_MAX_PAGE))
    : 1;

  return {
    query,
    locality: localityIsValid ? trimmedLocality.toLowerCase() : "",
    page,
    malformed:
      (params.q !== undefined && rawQuery === null) ||
      (params.locality !== undefined && (rawLocality === null || !localityIsValid)) ||
      (params.page !== undefined && rawPage === null) ||
      !pageIsValid ||
      (rawPage !== undefined && (!Number.isSafeInteger(parsedPage) || parsedPage < 1 || parsedPage > CLUB_DIRECTORY_MAX_PAGE)),
  };
}

function associationDate(now: Date): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function validDateOnly(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const stamp = Date.UTC(year, month - 1, day);
  const date = new Date(stamp);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? stamp
    : null;
}

export function daysSinceClubVerification(lastVerifiedOn: string, now = new Date()): number | null {
  const verified = validDateOnly(lastVerifiedOn);
  const today = validDateOnly(associationDate(now));
  if (verified === null || today === null) return null;
  return Math.floor((today - verified) / 86_400_000);
}

export function isClubVerificationOverdue(lastVerifiedOn: string, now = new Date()): boolean {
  const elapsedDays = daysSinceClubVerification(lastVerifiedOn, now);
  return elapsedDays !== null && elapsedDays > 90;
}

const E164_PATTERN = /^\+[1-9]\d{7,14}$/;
const APPROVED_DIRECTIONS_HOSTS = new Set([
  "maps.google.com",
  "maps.app.goo.gl",
  "www.google.com",
  "google.com",
  "www.openstreetmap.org",
  "openstreetmap.org",
  "maps.apple.com",
]);

export function validE164(value: unknown): string | null {
  return typeof value === "string" && E164_PATTERN.test(value) ? value : null;
}

export function validPublicEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim();
  if (email.length > 254) return null;
  const pieces = email.split("@");
  if (pieces.length !== 2) return null;
  const [local, domain] = pieces;
  if (!local || local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return null;
  if (!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)) return null;
  const labels = domain.split(".");
  if (labels.length < 2 || labels.some((label) => !label || label.length > 63 || !/^[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?$/i.test(label))) return null;
  return labels.at(-1)!.length >= 2 ? email : null;
}

export function validDirectionsUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (!APPROVED_DIRECTIONS_HOSTS.has(url.hostname.toLowerCase())) return null;
    if ((url.hostname === "www.google.com" || url.hostname === "google.com") && !url.pathname.startsWith("/maps")) return null;
    if (url.hostname === "www.openstreetmap.org" || url.hostname === "openstreetmap.org") {
      if (!url.pathname.startsWith("/search") && !url.pathname.startsWith("/directions")) return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export type ClubContactActions = {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  directions: string | null;
};

export function clubContactActions(club: {
  name: string;
  phone_e164: unknown;
  whatsapp_e164: unknown;
  email_public: unknown;
  directions_url: unknown;
}): ClubContactActions {
  const phone = validE164(club.phone_e164);
  const whatsappNumber = validE164(club.whatsapp_e164);
  const email = validPublicEmail(club.email_public);
  return {
    phone: phone ? `tel:${phone}` : null,
    whatsapp: whatsappNumber
      ? `https://wa.me/${whatsappNumber.slice(1)}?text=${encodeURIComponent(`Hello, I would like to ask about training at ${club.name}.`)}`
      : null,
    email: email ? `mailto:${email}` : null,
    directions: validDirectionsUrl(club.directions_url),
  };
}

export function associationContactAction(value: unknown): { label: string; href: string } | null {
  if (typeof value !== "string") return null;
  const contact = value.trim();
  const phone = validE164(contact);
  if (phone) return { label: contact, href: `tel:${phone}` };
  const email = validPublicEmail(contact);
  if (email) return { label: email, href: `mailto:${email}` };
  return null;
}
