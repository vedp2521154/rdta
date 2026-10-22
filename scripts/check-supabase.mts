import nextEnv from "@next/env";
import { readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateSupabasePublicConfig } from "../src/lib/supabase/config-validation.ts";
import { probeSupabase } from "./lib/supabase-probe.ts";

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--production")) {
    console.log("Usage: npm run db:check [-- --production]");
    process.exitCode = 2;
    return;
  }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const mode = args.includes("--production") ? "production" : "development";
  process.env.NODE_ENV = mode;
  let envLoadFailed = false;
  nextEnv.loadEnvConfig(root, mode === "development", {
    info() {}, error() { envLoadFailed = true; },
  });
  if (envLoadFailed) throw new Error("environment_load_failed");

  const result = validateSupabasePublicConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  const configuration = {
    mode,
    status: result.status,
    urlPresent: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()),
    publishableKeyPresent: Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()),
    siteUrlPresent: Boolean(process.env.SITE_URL?.trim()),
    ...(result.status !== "ready" ? { issues: result.issues } : {}),
  };
  const localMigrationFiles = (await readdir(resolve(root, "supabase/migrations")))
    .filter((name) => /^\d+_.+\.sql$/.test(name)).sort();
  if (result.status !== "ready") {
    console.log(JSON.stringify({
      configuration, liveDatabaseConnection: "not_attempted_configuration_blocked",
      requiredMigrationsApplied: "not_verified", accessPoliciesVerified: "not_verified",
      localMigrationFiles,
    }, null, 2));
    process.exitCode = 2;
    return;
  }
  const report = await probeSupabase(result.config);
  console.log(JSON.stringify({ configuration, ...report, localMigrationFiles }, null, 2));
  process.exitCode = report.readChecks === "passed" && report.liveDatabaseConnection === "verified" ? 0 : 1;
}

main().catch(() => {
  // Exception text may contain a URL, key, or response body. Never print it.
  console.error("Supabase verification could not complete. Check local configuration and rerun; no credential values were logged.");
  process.exitCode = 1;
});
