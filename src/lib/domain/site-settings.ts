import { z } from "zod";
import { validE164, validPublicEmail } from "./clubs.ts";
import { validDirectionsUrl } from "./clubs.ts";

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable().transform((value) => value || null);

function safeHttps(value: string, allowedHosts?: readonly string[]) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hostname.endsWith(".local")) return false;
    if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url.hostname)) return false;
    return !allowedHosts || allowedHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch { return false; }
}

const social = z.object({
  website: optionalText(2048).refine((value) => value === null || safeHttps(value), "Use a public HTTPS website URL."),
  facebook: optionalText(2048).refine((value) => value === null || safeHttps(value, ["facebook.com"]), "Use an approved Facebook URL."),
  instagram: optionalText(2048).refine((value) => value === null || safeHttps(value, ["instagram.com"]), "Use an approved Instagram URL."),
  youtube: optionalText(2048).refine((value) => value === null || safeHttps(value, ["youtube.com", "youtu.be"]), "Use an approved YouTube URL."),
}).strict();

export const SiteContentSchema = z.object({
  association_name: optionalText(180),
  home_hero_title: optionalText(100),
  home_hero_description: optionalText(360),
  mission: optionalText(3000),
  about: optionalText(6000),
  founder_name: optionalText(160),
  founder_role: optionalText(160),
  founder_vision: optionalText(1600),
  history: optionalText(6000),
  affiliation_wording: optionalText(2000),
  public_contact: optionalText(240),
  phone_e164: optionalText(20).refine((value) => value === null || validE164(value) !== null, "Enter a valid international phone number."),
  whatsapp_e164: optionalText(20).refine((value) => value === null || validE164(value) !== null, "Enter a valid international WhatsApp number."),
  public_phone_numbers: z.array(z.string().refine((value) => validE164(value) !== null, "Enter a valid international phone number.")).max(5).optional().nullable().transform((value) => value ?? []),
  directions_url: optionalText(2048).refine((value) => value === null || validDirectionsUrl(value) !== null, "Use an approved public map directions link."),
  public_email: optionalText(254).refine((value) => value === null || validPublicEmail(value) !== null, "Enter a valid public email address."),
  public_address: optionalText(500),
  privacy_contact: optionalText(254).refine((value) => value === null || validPublicEmail(value) !== null, "Use an email address for privacy and corrections."),
  privacy_text: optionalText(12000),
  privacy_version: optionalText(40),
  social_links: social.optional().nullable().transform((value) => value ?? { website: null, facebook: null, instagram: null, youtube: null }),
  brand_references: z.object({ logo_asset_id: z.union([z.string().uuid(), z.literal(""), z.null()]).optional().transform((value) => value || null) }).strict().optional().nullable().transform((value) => value ?? { logo_asset_id: null }),
}).strict();

export type SiteContent = z.output<typeof SiteContentSchema>;

export function validateSiteContent(value: unknown, strict = false) {
  const result = SiteContentSchema.safeParse(value);
  if (!result.success) return result;
  if (strict) {
    const fields: (keyof SiteContent)[] = ["association_name", "privacy_version"];
    for (const field of fields) {
      if (!result.data[field]) return { success: false as const, error: new z.ZodError([{ code: "custom", path: [field], message: `${field === "association_name" ? "Official association name" : "Privacy version"} is required for publication.` }]) };
    }
    if (!result.data.public_contact && !result.data.phone_e164 && !result.data.whatsapp_e164 && !result.data.public_phone_numbers.length && !result.data.public_email) {
      return { success: false as const, error: new z.ZodError([{ code: "custom", path: ["public_contact"], message: "Add at least one approved public contact method before publication." }]) };
    }
  }
  return result;
}

export function normalizePhoneInput(value: string) {
  return value.trim().replace(/[\s().-]/g, "");
}

export function formatPublicPhone(value: string) {
  return /^\+91\d{10}$/.test(value) ? `+91 ${value.slice(3,8)} ${value.slice(8)}` : value;
}

export function toSiteContentFields(content: unknown): SiteContent {
  const parsed = SiteContentSchema.safeParse(content);
  return parsed.success ? parsed.data : SiteContentSchema.parse({});
}
