import assert from "node:assert/strict";
import test from "node:test";
import { isPublicAnalyticsEnabled, sanitizePublicAnalyticsEvent } from "../../src/lib/analytics/public-analytics.ts";

test("analytics requires Vercel production and explicit owner opt-in", () => {
  assert.equal(isPublicAnalyticsEnabled({ VERCEL: "1", VERCEL_ENV: "production", RDTA_ENABLE_WEB_ANALYTICS: "true" }), true);
  assert.equal(isPublicAnalyticsEnabled({ VERCEL: "1", VERCEL_ENV: "preview", RDTA_ENABLE_WEB_ANALYTICS: "true" }), false);
  assert.equal(isPublicAnalyticsEnabled({ VERCEL: undefined, VERCEL_ENV: "production", RDTA_ENABLE_WEB_ANALYTICS: "true" }), false);
  assert.equal(isPublicAnalyticsEnabled({ VERCEL: "1", VERCEL_ENV: "production", RDTA_ENABLE_WEB_ANALYTICS: undefined }), false);
});

test("analytics page views remove query strings and fragments", () => {
  assert.deepEqual(
    sanitizePublicAnalyticsEvent({ type: "pageview", url: "https://rdta.example/clubs?q=private+search#results" }),
    { type: "pageview", url: "https://rdta.example/clubs" },
  );
  assert.deepEqual(
    sanitizePublicAnalyticsEvent({ type: "pageview", url: "/contact?email=private@example.com" }),
    { type: "pageview", url: "/contact" },
  );
});
