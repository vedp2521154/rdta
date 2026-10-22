import test from "node:test";
import assert from "node:assert/strict";
import {
  associationContactAction,
  clubContactActions,
  daysSinceClubVerification,
  isClubVerificationOverdue,
  normalizeClubDirectoryFilters,
  normalizeClubSearch,
  validDirectionsUrl,
} from "../../src/lib/domain/clubs.ts";

test("directory filters trim and bound search text, normalize locality and page", () => {
  assert.equal(normalizeClubSearch("  Ranchi Taekwondo  "), "Ranchi Taekwondo");
  assert.equal(normalizeClubSearch(`${"a".repeat(100)}b`), "a".repeat(100));
  assert.deepEqual(normalizeClubDirectoryFilters({ q: "  Club ", locality: "Kanke-Road", page: "2" }), {
    query: "Club", locality: "kanke-road", page: 2, malformed: false,
  });
});

test("repeated or malformed filters normalize safely to empty filters and first page", () => {
  assert.deepEqual(normalizeClubDirectoryFilters({ q: ["one", "two"], locality: "unsafe,filter", page: "-2" }), {
    query: "", locality: "", page: 1, malformed: true,
  });
});

test("club verification freshness follows India calendar dates at the 90-day boundary", () => {
  const atIndiaMidnight = new Date("2026-10-12T18:31:00.000Z"); // 13 Oct in India.
  assert.equal(daysSinceClubVerification("2026-07-15", atIndiaMidnight), 90);
  assert.equal(isClubVerificationOverdue("2026-07-15", atIndiaMidnight), false);
  assert.equal(daysSinceClubVerification("2026-07-14", atIndiaMidnight), 91);
  assert.equal(isClubVerificationOverdue("2026-07-14", atIndiaMidnight), true);
  assert.equal(isClubVerificationOverdue("2026-10-14", atIndiaMidnight), false);
  assert.equal(isClubVerificationOverdue("2026-02-30", atIndiaMidnight), false);
});

test("contact links use validated E.164, encoded WhatsApp text, email and approved map hosts", () => {
  const actions = clubContactActions({
    name: "Ranchi Taekwondo & Fitness",
    phone_e164: "+919876543210",
    whatsapp_e164: "+919876543210",
    email_public: "training@example.org",
    directions_url: "https://www.google.com/maps/search/?api=1&query=Ranchi",
  });
  assert.equal(actions.phone, "tel:+919876543210");
  assert.match(actions.whatsapp ?? "", /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.equal(decodeURIComponent(new URL(actions.whatsapp ?? "").searchParams.get("text") ?? ""), "Hello, I would like to ask about training at Ranchi Taekwondo & Fitness.");
  assert.equal(actions.email, "mailto:training@example.org");
  assert.equal(actions.directions, "https://www.google.com/maps/search/?api=1&query=Ranchi");
  assert.deepEqual(associationContactAction("+919876543210"), { label: "+919876543210", href: "tel:+919876543210" });
});

test("unsafe, malformed and non-approved contact destinations are omitted", () => {
  assert.equal(validDirectionsUrl("javascript:alert(1)"), null);
  assert.equal(validDirectionsUrl("https://maps.google.com.evil.invalid/path"), null);
  assert.equal(validDirectionsUrl("https://user:pass@maps.google.com/maps"), null);
  assert.equal(validDirectionsUrl("https://maps.google.com:8443/maps"), null);
  const actions = clubContactActions({
    name: "Example Club",
    phone_e164: "12345",
    whatsapp_e164: "+1",
    email_public: "bad..address@example.org",
    directions_url: "http://maps.google.com/maps",
  });
  assert.deepEqual(actions, { phone: null, whatsapp: null, email: null, directions: null });
  assert.equal(associationContactAction("<script>alert(1)</script>"), null);
});
