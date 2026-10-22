import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import test from "node:test";
import nextEnv from "@next/env";
import { validateSupabasePublicConfig } from "../../src/lib/supabase/config-validation.ts";
import { classifySupabaseFailure, probeSupabase } from "../../scripts/lib/supabase-probe.ts";

const config = { url: "https://rdta.example", key: "sb_publishable_synthetic_test_key" };
const jwt = (role: string) => ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ role })).toString("base64url"), "synthetic"].join(".");

test("Supabase config accepts publishable/local anon keys and rejects privileged or user keys", () => {
  assert.equal(validateSupabasePublicConfig(config.url, config.key).status, "ready");
  assert.equal(validateSupabasePublicConfig("http://127.0.0.1:54321", jwt("anon")).status, "ready");
  assert.deepEqual(validateSupabasePublicConfig(undefined, undefined), { status: "missing", issues: ["missing_url", "missing_publishable_key"] });
  for (const key of ["sb_secret_synthetic", jwt("service_role"), jwt("authenticated"), "placeholder"]) {
    assert.deepEqual(validateSupabasePublicConfig(config.url, key), { status: "invalid", issues: ["invalid_publishable_key"] });
  }
  assert.deepEqual(validateSupabasePublicConfig(undefined, "sb_secret_synthetic"), {
    status: "invalid", issues: ["missing_url", "invalid_publishable_key"],
  });
  for (const url of ["not-a-url", "http://remote.example", "https://user:password@rdta.example", "https://rdta.example/rest/v1", "https://rdta.example/?key=private", "https://rdta.example/#private"]) {
    assert.deepEqual(validateSupabasePublicConfig(url, config.key), { status: "invalid", issues: ["invalid_url"] });
  }
});

test("database failures distinguish permissions, credentials, missing schema/cache, and connectivity", () => {
  assert.equal(classifySupabaseFailure({ code: "42501" }, 401), "permission_denied");
  assert.equal(classifySupabaseFailure({ code: "PGRST205" }, 404), "schema_mismatch");
  assert.equal(classifySupabaseFailure({ code: "PGRST202" }, 404), "schema_mismatch");
  assert.equal(classifySupabaseFailure({ code: "PGRST106" }, 406), "schema_not_exposed");
  assert.equal(classifySupabaseFailure({ code: "PGRST301" }, 401), "authentication_failed");
  assert.equal(classifySupabaseFailure({ code: "PGRST002" }, 503), "connection_failed");
  assert.equal(classifySupabaseFailure({}, 0), "connection_failed");
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

function transport(options: { missing?: boolean; leak?: boolean; empty?: boolean; badAuth?: boolean } = {}) {
  const requests: { path: string; method: string }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    requests.push({ path: url.pathname, method });
    assert.equal(method, "GET");
    assert.equal(init?.cache, "no-store");
    assert.equal(init?.redirect, "error");
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("apikey"), config.key);
    if (options.badAuth) return json({ message: "synthetic private error", code: "PGRST301" }, 401);
    if (headers.get("accept-profile") === "private") {
      assert.equal(url.searchParams.get("limit"), "0");
      return options.leak ? json([]) : json({ code: "PGRST106", message: "private" }, 406);
    }
    if (url.pathname.includes("/rpc/")) {
      if (options.missing) return json({ code: "PGRST202", message: "missing" }, 404);
      if (url.pathname.endsWith("public_activity_now")) return json("2026-10-18T00:00:00Z");
      if (url.pathname.includes("search_public_")) return json({ items: [], totalCount: 0 });
      return json({ code: "42501", message: "sign-in required" }, 401);
    }
    if (options.missing) return json({ code: "PGRST205", message: "missing" }, 404);
    if (url.searchParams.get("publication_state") === "neq.published") return json(options.leak ? [{ id: "private-id" }] : []);
    return json(options.empty ? [] : [{ id: "public-id", publication_state: "published", content: { synthetic: "not for logging" } }]);
  };
  return { fetcher, requests };
}

test("read-only probe verifies actual table responses but keeps migration/staff acceptance separate", async () => {
  const mock = transport();
  const report = await probeSupabase(config, mock.fetcher);
  assert.equal(report.liveDatabaseConnection, "verified");
  assert.equal(report.readChecks, "passed");
  assert.equal(report.publishedContent, "rows_read");
  assert.equal(mock.requests.length, 27);
  assert.match(report.migrations, /not_verified/);
  assert.match(report.staffPermissions, /not_verified/);
  assert.doesNotMatch(JSON.stringify(report), /public-id|not for logging|sb_publishable|sign-in required/);
});

test("empty successful database queries prove connectivity, not populated content or complete RLS", async () => {
  const report = await probeSupabase(config, transport({ empty: true }).fetcher);
  assert.equal(report.liveDatabaseConnection, "verified");
  assert.equal(report.publishedContent, "not_verified_no_published_rows_read");
  assert.match(report.accessPolicies, /partial/);
});

test("missing migrations or invalid keys cannot be counted as successful denial checks", async () => {
  for (const options of [{ missing: true }, { badAuth: true }]) {
    const report = await probeSupabase(config, transport(options).fetcher);
    assert.equal(report.liveDatabaseConnection, "not_verified");
    assert.equal(report.readChecks, "failed");
    assert.ok(report.checks.some((check) => check.name.includes("anonymous_denial") && check.status === "failed"));
  }
});

test("private-schema exposure and unpublished-row leaks fail verification", async () => {
  const report = await probeSupabase(config, transport({ leak: true }).fetcher);
  assert.equal(report.liveDatabaseConnection, "verified");
  assert.equal(report.readChecks, "failed");
  assert.ok(report.checks.some((check) => check.outcome === "unpublished_row_exposed"));
  assert.ok(report.checks.some((check) => check.outcome === "private_schema_accessible"));
});

test("network errors never expose credential-bearing exception messages", async () => {
  const report = await probeSupabase(config, async () => { throw new Error(`synthetic ${config.key}`); });
  assert.equal(report.liveDatabaseConnection, "not_verified");
  assert.equal(report.readChecks, "failed");
  assert.doesNotMatch(JSON.stringify(report), /sb_publishable|synthetic/);
});

test("CLI privileged config stops before a request and logs no values", () => {
  // A supplied invalid process value takes precedence over any developer env file.
  const result = spawnSync(process.execPath, ["--experimental-strip-types", resolve("scripts/check-supabase.mts")], {
    encoding: "utf8",
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: config.url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_synthetic_private_marker" },
  });
  assert.equal(result.status, 2);
  const report = JSON.parse(result.stdout);
  assert.equal(report.liveDatabaseConnection, "not_attempted_configuration_blocked");
  assert.doesNotMatch(result.stdout + result.stderr, /synthetic_private_marker|https:\/\/rdta\.example/);
});

test("Next config rejects privileged public keys before browser bundling, even without a URL", () => {
  const result = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", "import './next.config.ts'"], {
    encoding: "utf8",
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_synthetic_private_marker" },
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid Supabase public configuration/);
  assert.doesNotMatch(result.stdout + result.stderr, /synthetic_private_marker/);
});

test("diagnostic uses Next env precedence and production/development selection", async () => {
  const directory = await mkdtemp(join(tmpdir(), "rdta-env-test-"));
  try {
    await writeFile(join(directory, ".env.local"), "RDTA_ENV_TEST=local\n");
    await writeFile(join(directory, ".env.development.local"), "RDTA_ENV_TEST=development\n");
    await writeFile(join(directory, ".env.production.local"), "RDTA_ENV_TEST=production\n");
    const oldValue = process.env.RDTA_ENV_TEST;
    try {
      delete process.env.RDTA_ENV_TEST;
      nextEnv.loadEnvConfig(directory, true, { info() {}, error() {} }, true);
      assert.equal(process.env.RDTA_ENV_TEST, "development");
      nextEnv.loadEnvConfig(directory, false, { info() {}, error() {} }, true);
      assert.equal(process.env.RDTA_ENV_TEST, "production");
    } finally {
      nextEnv.resetEnv();
      if (oldValue === undefined) delete process.env.RDTA_ENV_TEST;
      else process.env.RDTA_ENV_TEST = oldValue;
    }
  } finally {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep));
    assert.ok(basename(directory).startsWith("rdta-env-test-"));
    await rm(directory, { recursive: true, force: true });
  }
});
