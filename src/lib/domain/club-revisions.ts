import { z } from "zod";
import { validDirectionsUrl, validE164, validPublicEmail } from "./clubs.ts";

const uuid = z.string().uuid();
const optionalText = (max: number) => z.union([z.string().trim().max(max), z.null()]).transform((value) => value || null);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const timeRange = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d\s*(?:-|–|to)\s*(?:[01]\d|2[0-3]):[0-5]\d$/i)
  .refine((value) => { const parts = value.match(/^((?:[01]\d|2[0-3]):[0-5]\d)\s*(?:-|–|to)\s*((?:[01]\d|2[0-3]):[0-5]\d)$/i); return Boolean(parts && parts[1] < parts[2]); }, "Training time must end after it starts.");
const slot = z.union([
  timeRange,
  z.object({ start_time: time, end_time: time }).strict().refine((value) => value.start_time < value.end_time, "Training time must end after it starts."),
  z.object({ start: time, end: time }).strict().refine((value) => value.start < value.end, "Training time must end after it starts."),
]);
export const ClubScheduleSchema = z.object({
  monday: z.array(slot).max(8).optional(),
  tuesday: z.array(slot).max(8).optional(),
  wednesday: z.array(slot).max(8).optional(),
  thursday: z.array(slot).max(8).optional(),
  friday: z.array(slot).max(8).optional(),
  saturday: z.array(slot).max(8).optional(),
  sunday: z.array(slot).max(8).optional(),
  note: z.string().trim().max(500).optional(),
}).strict();

export const ClubRevisionPayloadSchema = z.object({
  kind: z.literal("club"),
  schema_version: z.literal(1),
  name: z.string().trim().max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase URL slug with hyphens.").max(100),
  locality_id: z.union([uuid, z.literal("")]),
  address: z.string().trim().max(500),
  phone_e164: optionalText(20).refine((value) => value === null || validE164(value) !== null, "Enter a valid international phone number."),
  whatsapp_e164: optionalText(20).refine((value) => value === null || validE164(value) !== null, "Enter a valid international WhatsApp number."),
  email_public: optionalText(254).refine((value) => value === null || validPublicEmail(value) !== null, "Enter a valid public email address."),
  directions_url: optionalText(2048).refine((value) => value === null || validDirectionsUrl(value) !== null, "Use an approved secure map link."),
  description: optionalText(4000),
  joining_instructions: optionalText(2000),
  schedule: ClubScheduleSchema.nullable(),
  eligibility_text: optionalText(1000),
  coach_summary: optionalText(1000),
  cover_media_id: z.union([z.literal(""), uuid, z.null()]).transform((value) => value || null),
  club_state: z.enum(["active", "inactive"]),
  last_verified_on: z.string().refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), "Choose a valid verification date.").refine((value) => {
    if (!value) return true;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }, "Choose a valid calendar date."),
}).strict();

export type ClubRevisionPayload = z.output<typeof ClubRevisionPayloadSchema>;

export function parseSchedule(value: unknown): z.output<typeof ClubScheduleSchema> | null {
  if (typeof value === "string") {
    if (!value.trim()) return null;
    try { value = JSON.parse(value) as unknown; } catch { return null; }
  }
  const parsed = ClubScheduleSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function validateClubPayload(value: unknown, strict = false) {
  const parsed = ClubRevisionPayloadSchema.safeParse(value);
  if (!parsed.success || !strict) return parsed;

  const club = parsed.data;
  const localToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const issues: z.ZodIssue[] = [];
  if (!club.name) issues.push({ code: "custom", path: ["name"], message: "Enter the approved club name." });
  if (!club.locality_id) issues.push({ code: "custom", path: ["locality_id"], message: "Choose an enabled locality." });
  if (!club.address) issues.push({ code: "custom", path: ["address"], message: "Enter the confirmed public training address." });
  if (!club.phone_e164 && !club.whatsapp_e164 && !club.email_public) issues.push({ code: "custom", path: ["phone_e164"], message: "Add one verified public phone number, WhatsApp number or email address." });
  if (!club.last_verified_on) issues.push({ code: "custom", path: ["last_verified_on"], message: "Enter the date these facts were confirmed." });
  else if (club.last_verified_on > localToday) issues.push({ code: "custom", path: ["last_verified_on"], message: "Verification date cannot be in the future." });

  return issues.length ? { success: false as const, error: new z.ZodError(issues) } : parsed;
}
