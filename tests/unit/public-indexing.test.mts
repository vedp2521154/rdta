import assert from "node:assert/strict";
import test from "node:test";
import { isPublicIndexingEnabled } from "../../src/lib/seo/indexing.ts";

test("public search indexing is production-only and requires explicit opt-in", () => {
  assert.equal(isPublicIndexingEnabled({ NODE_ENV: "development", SITE_INDEXING_ENABLED: "true" }), false);
  assert.equal(isPublicIndexingEnabled({ NODE_ENV: "production", SITE_INDEXING_ENABLED: undefined }), false);
  assert.equal(isPublicIndexingEnabled({ NODE_ENV: "production", SITE_INDEXING_ENABLED: "TRUE" }), false);
  assert.equal(isPublicIndexingEnabled({ NODE_ENV: "production", SITE_INDEXING_ENABLED: "true" }), true);
});
