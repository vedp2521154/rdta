import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { DESKTOP_NAV_QUERY, isActivitySection, isNavigationSection } from "../../src/lib/navigation.ts";

test("home is active only at the root and section matching respects URL boundaries", () => {
  assert.equal(isNavigationSection("/", "/"), true);
  assert.equal(isNavigationSection("/about", "/"), false);
  assert.equal(isNavigationSection("/clubs", "/clubs"), true);
  assert.equal(isNavigationSection("/clubs/a-club", "/clubs"), true);
  assert.equal(isNavigationSection("/clubs-other", "/clubs"), false);
  assert.equal(isNavigationSection("/admin/events/revisions/a", "/admin/events"), true);
  assert.equal(isNavigationSection("/admin/events-other", "/admin/events"), false);
});

test("the navigation resize behavior and CSS collapse at the same boundary", async () => {
  const css = await readFile(new URL("../../src/app/globals.css", import.meta.url), "utf8");
  const desktopBoundary = Number(DESKTOP_NAV_QUERY.match(/\d+/)?.[0]);
  assert.ok(Number.isInteger(desktopBoundary));
  assert.match(css, new RegExp(`@media \\(max-width: ${desktopBoundary - 1}px\\)\\s*\\{[\\s\\S]{0,300}\\.public-header__inner`));
});

test("the activities navigation group includes only events and notices and their details", () => {
  for (const path of ["/events", "/events/a", "/notices", "/notices/a"]) assert.equal(isActivitySection(path), true);
  for (const path of ["/", "/events-other", "/notices-other", "/admin/events"]) assert.equal(isActivitySection(path), false);
});
