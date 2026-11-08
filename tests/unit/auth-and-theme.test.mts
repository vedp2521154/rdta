import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { roleCan } from "../../src/lib/auth/capabilities.ts";
import { authCallbackUrl, getSiteOrigin, safeReturnPath, safeVisitorReturnPath, visitorAuthCallbackUrl } from "../../src/lib/auth/return-path.ts";
import { parseThemePreference, serializeThemeCookie } from "../../src/lib/theme/preference.ts";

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

test("theme defaults safely, persists explicit preference, and styles System from OS preference", async () => {
  assert.equal(parseThemePreference(undefined), "system");
  assert.equal(parseThemePreference("unexpected"), "system");
  assert.equal(parseThemePreference("dark"), "dark");
  assert.equal(serializeThemeCookie("light", false), "rdta-theme=light; Path=/; Max-Age=31536000; SameSite=Lax");
  assert.equal(serializeThemeCookie("dark", true), "rdta-theme=dark; Path=/; Max-Age=31536000; SameSite=Lax; Secure");

  const css = await readFile(new URL("../../src/app/globals.css", import.meta.url), "utf8");
  assert.match(css, /html\[data-theme="system"\][\s\S]*prefers-color-scheme:\s*dark/);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.match(css, /--focus-ring:/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);

  const light = css.match(/:root\s*\{([^}]*)\}/)?.[1];
  const dark = [...css.matchAll(/html\[data-theme="dark"\]\s*\{([^}]*)\}/g)]
    .map((match) => match[1])
    .find((block) => block.includes("--page-background"));
  const systemDark = css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*html\[data-theme="system"\]\s*\{([^}]*)\}/)?.[1];
  assert.ok(light && dark && systemDark);

  const token = (block: string, name: string) => {
    const value = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    assert.ok(value, `missing ${name} token`);
    return value;
  };
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
    const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  };
  const contrast = (foreground: string, background: string) => {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  };

  for (const palette of [light, dark]) {
    for (const [foreground, background] of [
      ["--text-main", "--page-background"],
      ["--text-muted", "--surface"],
      ["--text-placeholder", "--input-background"],
      ["--control-primary-text", "--control-primary"],
      ["--control-primary-text", "--control-danger"],
      ["--link", "--page-background"],
      ["--link", "--surface"],
      ["--link-hover", "--surface"],
      ["--control-accent-text", "--control-accent"],
      ["--control-disabled-text", "--control-disabled"],
    ]) {
      assert.ok(contrast(token(palette, foreground), token(palette, background)) >= 4.5, `${foreground} must contrast with ${background}`);
    }
    assert.ok(contrast(token(palette, "--focus-ring"), token(palette, "--surface")) >= 3, "focus ring must contrast against a surface");
    assert.ok(contrast(token(palette, "--focus-ring"), token(palette, "--page-background")) >= 3, "focus ring must contrast against the page");
  }
  assert.match(systemDark, /--page-background:\s*#0b1220/);
});
