import { z } from "zod";

const nullableText = (max: number) => z.string().trim().max(max).nullable();
export const AchievementSchema = z.object({
  kind: z.literal("achievement"), schema_version: z.literal(1),
  title: z.string().trim().min(1).max(180), slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  subject_type: z.enum(["association", "team", "individual"]), approved_subject_name: nullableText(160),
  event_name: z.string().trim().min(1).max(180), date_precision: z.enum(["exact", "year_only"]),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), event_year: z.number().int().min(1900).max(2200).nullable(),
  venue: nullableText(240), category: z.string().trim().min(1).max(120), result: z.string().trim().min(1).max(500),
  description: nullableText(3000), media_id: z.string().uuid().nullable(),
}).strict().superRefine((value, ctx) => {
  if (value.date_precision === "exact" ? !value.event_date || value.event_year !== null : value.event_date !== null || value.event_year === null) {
    ctx.addIssue({ code: "custom", message: "Choose exactly one date format.", path: ["date_precision"] });
  }
  if (value.subject_type === "individual" && !value.approved_subject_name?.trim()) {
    ctx.addIssue({ code: "custom", message: "An approved public display name is required for individual results.", path: ["approved_subject_name"] });
  }
});
export type AchievementPayload = z.infer<typeof AchievementSchema>;
export function validateAchievement(value: unknown) { return AchievementSchema.safeParse(value); }
export function achievementDate(value: Pick<AchievementPayload, "date_precision" | "event_date" | "event_year">) {
  return value.date_precision === "year_only" ? String(value.event_year) : value.event_date!;
}
