import assert from "node:assert/strict";
import test from "node:test";
import { roleCan } from "../../src/lib/auth/capabilities.ts";
import { getSiteOrigin, safeReturnPath } from "../../src/lib/auth/return-path.ts";

test("callback destinations are internal and allowlisted", () => {
  assert.equal(safeReturnPath("/admin/staff"), "/admin/staff");
  assert.equal(safeReturnPath("/admin/recovery?next=https://evil.example"), "/admin/recovery");
  assert.equal(safeReturnPath("https://evil.example/admin"), "/admin");
  assert.equal(safeReturnPath("//evil.example/admin"), "/admin");
  assert.equal(safeReturnPath("/\\evil.example"), "/admin");
  assert.equal(safeReturnPath("/admin/%2f%2fevil.example"), "/admin");
});

test("callback origin is configured and never inferred from an untrusted request", () => {
  const oldSiteUrl = process.env.SITE_URL;
  const oldNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  process.env.SITE_URL = "https://rdta.example";
  assert.equal(getSiteOrigin(), "https://rdta.example");
  process.env.SITE_URL = "https://rdta.example/unexpected-path";
  assert.equal(getSiteOrigin(), null);
  process.env.SITE_URL = "http://rdta.example";
  assert.equal(getSiteOrigin(), null);
  if (oldSiteUrl === undefined) delete process.env.SITE_URL;
  else process.env.SITE_URL = oldSiteUrl;
  if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = oldNodeEnv;
});

test("only administrators receive staff capabilities", () => {
  for (const capability of ["dashboard:access", "content:draft", "content:publish", "staff:manage", "settings:manage", "evidence:read"] as const) {
    assert.equal(roleCan("editor", capability), false);
    assert.equal(roleCan("admin", capability), true);
  }
});
