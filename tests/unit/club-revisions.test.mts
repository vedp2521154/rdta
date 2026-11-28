import test from "node:test";
import assert from "node:assert/strict";
import { ClubRevisionPayloadSchema, validateClubPayload } from "../../src/lib/domain/club-revisions.ts";

const validClub = {
  kind: "club", schema_version: 1, name: "Sample club", slug: "sample-club",
  locality_id: "10000000-0000-4000-8000-000000000001", address: "Verified address",
  phone_e164: "+919876543210", whatsapp_e164: null, email_public: null, directions_url: null,
  description: null, joining_instructions: null, schedule: { monday: ["18:00-19:30"] },
  eligibility_text: null, coach_summary: null, cover_media_id: null, club_state: "active", last_verified_on: "2026-10-12",
};

test("club revision schema accepts bounded optional draft fields and a strict schedule", () => {
  const parsed = ClubRevisionPayloadSchema.safeParse({ ...validClub, name: "", last_verified_on: "" });
  assert.equal(parsed.success, true);
  assert.equal(validateClubPayload({ ...validClub, unexpected: "private data" }).success, false);
  assert.equal(validateClubPayload({ ...validClub, schedule: { monday: ["any text"] } }).success, false);
  assert.equal(validateClubPayload({ ...validClub, schedule: { monday: ["20:00-19:00"] } }).success, false);
});

test("strict submission needs approved contact facts and rejects future verification dates", () => {
  assert.equal(validateClubPayload({ ...validClub, phone_e164: null }, true).success, false);
  assert.equal(validateClubPayload({ ...validClub, last_verified_on: "2035-01-01" }, true).success, false);
  const missingFields = validateClubPayload({ ...validClub, locality_id: "", address: "" }, true);
  assert.equal(missingFields.success, false);
  if (!missingFields.success) assert.deepEqual(missingFields.error.issues.map(issue => issue.path), [["locality_id"], ["address"]]);
  assert.equal(validateClubPayload(validClub, true).success, true);
});
