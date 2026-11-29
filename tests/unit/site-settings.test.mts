import test from "node:test";
import assert from "node:assert/strict";
import { roleCan } from "../../src/lib/auth/capabilities.ts";
import { normalizePhoneInput, validateSiteContent } from "../../src/lib/domain/site-settings.ts";

const approvedContact = {
  association_name: "Synthetic local settings",
  privacy_version: "local-test-1",
  public_email: "contact@example.invalid",
};

test("site settings permit incomplete private drafts while publication requires approved basics", () => {
  assert.equal(validateSiteContent({ about: "Draft text" }).success, true);
  assert.equal(validateSiteContent({}, true).success, false);
  assert.equal(validateSiteContent(approvedContact, true).success, true);
  assert.equal(validateSiteContent({ ...approvedContact, unexpected_secret: "never accepted" }).success, false);
});

test("site contact and external destination validation rejects unsafe values", () => {
  assert.equal(validateSiteContent({ ...approvedContact, phone_e164: "+91 98765" }).success, false);
  assert.equal(validateSiteContent({ ...approvedContact, privacy_contact: "not-an-email" }).success, false);
  assert.equal(validateSiteContent({ ...approvedContact, social_links: { website: "javascript:alert(1)" } }).success, false);
  assert.equal(validateSiteContent({ ...approvedContact, social_links: { instagram: "https://unrelated.example/path" } }).success, false);
  assert.equal(validateSiteContent({ ...approvedContact, social_links: { instagram: "https://www.instagram.com/rdta" } }).success, true);
});

test("site settings and locality administration remain administrator-only", () => {
  assert.equal(roleCan("editor", "settings:manage"), false);
  assert.equal(roleCan("admin", "settings:manage"), true);
  assert.equal(roleCan("editor", "content:draft"), false);
});

test("phone formatting normalization retains the international plus and digits", () => {
  assert.equal(normalizePhoneInput("+91 (98765) 432-10"), "+919876543210");
});
