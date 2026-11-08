import assert from "node:assert/strict";
import test from "node:test";
import { canAccessResource } from "../../src/lib/auth/access-policy.ts";

test("access classes distinguish public, registered, and specifically authorized resources", () => {
  const anonymous = null;
  const visitor = { userId: "visitor-1" };
  const otherVisitor = { userId: "visitor-2" };

  assert.equal(canAccessResource({ level: "public" }, anonymous), true);
  assert.equal(canAccessResource({ level: "registered" }, anonymous), false);
  assert.equal(canAccessResource({ level: "registered" }, visitor), true);
  assert.equal(canAccessResource({ level: "specifically-authorized", authorizedUserIds: ["visitor-1"] }, visitor), true);
  assert.equal(canAccessResource({ level: "specifically-authorized", authorizedUserIds: ["visitor-1"] }, otherVisitor), false);
  assert.equal(canAccessResource({ level: "specifically-authorized", authorizedUserIds: ["visitor-1"] }, anonymous), false);
});
