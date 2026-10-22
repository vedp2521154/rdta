import test from "node:test";
import assert from "node:assert/strict";
import { classifyCollection, formatAssociationDate } from "../../src/lib/data/public/collection-state.ts";

test("public content distinguishes a genuinely empty collection from an unavailable query", () => {
  assert.deepEqual(classifyCollection([], null), { status: "available", items: [] });
  assert.deepEqual(classifyCollection(null, new Error("offline")), { status: "unavailable" });
  assert.deepEqual(classifyCollection(undefined, null), { status: "unavailable" });
});

test("public dates use India time and preserve year-only result precision", () => {
  assert.equal(formatAssociationDate("2030-01-10T04:30:00.000Z", true), "10 Jan 2030, 10:00 am");
  assert.equal(formatAssociationDate("2030-01-10"), "10 Jan 2030");
  assert.equal(formatAssociationDate(null), null);
});
