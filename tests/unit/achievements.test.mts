import test from "node:test";
import assert from "node:assert/strict";
import { achievementDate, validateAchievement } from "../../src/lib/domain/achievements.ts";

const base = {
  kind: "achievement", schema_version: 1, title: "District championship result", slug: "district-championship-result", subject_type: "team", approved_subject_name: null,
  event_name: "Verified competition", date_precision: "year_only", event_date: null, event_year: 2024, venue: null, category: "Team", result: "Finalist", description: null, media_id: null,
};

test("achievement payload preserves year-only date precision", () => {
  const parsed = validateAchievement(base);
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(achievementDate(parsed.data), "2024");
});

test("exact-date achievements require exactly an exact date", () => {
  assert.equal(validateAchievement({ ...base, date_precision: "exact", event_date: "2024-06-01", event_year: null }).success, true);
  assert.equal(validateAchievement({ ...base, date_precision: "exact", event_date: null }).success, false);
  assert.equal(validateAchievement({ ...base, event_year: 2024 }).success, true);
  assert.equal(validateAchievement({ ...base, event_date: "2024-06-01" }).success, false);
});

test("individual names require explicit display name and are not optional public data", () => {
  assert.equal(validateAchievement({ ...base, subject_type: "individual" }).success, false);
  assert.equal(validateAchievement({ ...base, subject_type: "individual", approved_subject_name: "Approved Public Name" }).success, true);
});

test("private athlete fields and unknown facts are rejected from public payload shape", () => {
  assert.equal(validateAchievement({ ...base, date_of_birth: "2000-01-01" }).success, false);
  assert.equal(validateAchievement({ ...base, school: "Example" }).success, false);
  assert.equal(validateAchievement({ ...base, athlete_contact: "+9100000000" }).success, false);
});

test("slugs stay stable and bounded", () => {
  assert.equal(validateAchievement({ ...base, slug: "not a slug" }).success, false);
  assert.equal(validateAchievement({ ...base, slug: "a".repeat(101) }).success, false);
});
