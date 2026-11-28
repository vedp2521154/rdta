import assert from "node:assert/strict";
import test from "node:test";
import { roleCan } from "../../src/lib/auth/capabilities.ts";
import { authCallbackUrl, getSiteOrigin, safeReturnPath, safeVisitorReturnPath, visitorAuthCallbackUrl } from "../../src/lib/auth/return-path.ts";

test("callback destinations are internal and allowlisted", () => {
  assert.equal(safeReturnPath("/admin/staff"), "/admin/staff");
  assert.equal(safeReturnPath("/admin/recovery?next=https://evil.example"), "/admin/recovery");
  assert.equal(safeReturnPath("https://evil.example/admin"), "/admin");
  assert.equal(safeReturnPath("//evil.example/admin"), "/admin");
  assert.equal(safeReturnPath("/\\evil.example"), "/admin");
  assert.equal(safeReturnPath("/admin/%2f%2fevil.example"), "/admin");
});

test("visitor callbacks can return only to the registered visitor area", () => {
  assert.equal(safeVisitorReturnPath("/member"), "/member");
  assert.equal(safeVisitorReturnPath("https://evil.example/member"), "/member");
  assert.equal(safeVisitorReturnPath("//evil.example/member"), "/member");
  assert.equal(safeVisitorReturnPath("/admin"), "/member");
  assert.equal(safeVisitorReturnPath("/member/athlete/123"), "/member");

  const oldSiteUrl = process.env.SITE_URL;
  const oldNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  process.env.SITE_URL = "https://rdta.example";
  assert.equal(visitorAuthCallbackUrl("/member"), "https://rdta.example/auth/callback?flow=visitor&next=%2Fmember");
  assert.equal(visitorAuthCallbackUrl("https://evil.example"), "https://rdta.example/auth/callback?flow=visitor&next=%2Fmember");
  if (oldSiteUrl === undefined) delete process.env.SITE_URL;
  else process.env.SITE_URL = oldSiteUrl;
  if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = oldNodeEnv;
});

test("callback origin is configured and never inferred from an untrusted request", () => {
  const oldSiteUrl = process.env.SITE_URL;
  const oldNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  process.env.SITE_URL = "https://rdta.example";
  assert.equal(getSiteOrigin(), "https://rdta.example");
  assert.equal(authCallbackUrl("https://evil.example"), "https://rdta.example/auth/callback?next=%2Fadmin%2Frecovery");
  process.env.SITE_URL = "https://rdta.example/unexpected-path";
  assert.equal(getSiteOrigin(), null);
  process.env.SITE_URL = "http://rdta.example";
  assert.equal(getSiteOrigin(), null);
  if (oldSiteUrl === undefined) delete process.env.SITE_URL;
  else process.env.SITE_URL = oldSiteUrl;
  if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = oldNodeEnv;
});

test("capabilities are role-derived and editors have no admin operations", () => {
  assert.equal(roleCan("editor", "dashboard:access"), true);
  assert.equal(roleCan("editor", "content:draft"), true);
  assert.equal(roleCan("editor", "content:publish"), false);
  assert.equal(roleCan("editor", "staff:manage"), false);
  assert.equal(roleCan("admin", "staff:manage"), true);
  assert.equal(roleCan("admin", "settings:manage"), true);
});
