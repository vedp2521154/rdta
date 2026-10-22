import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import nextEnv from "@next/env";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
if (args.length > 1 || args.some((arg) => arg !== "--linked")) {
  console.error("Usage: npm run db:types [-- --linked]");
  process.exit(2);
}
const linked = args.includes("--linked");
if (linked) {
  try {
    nextEnv.loadEnvConfig(root, true, { info() {}, error() { throw new Error("env_load_failed"); } });
    const configured = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const reference = readFileSync(resolve(root, "supabase/.temp/project-ref"), "utf8").trim();
    if (!/^[a-z]{20}$/.test(reference) || configured.hostname !== `${reference}.supabase.co`) throw new Error("project_mismatch");
  } catch {
    console.error("Type generation stopped: local Supabase configuration must match the linked project. No credentials were logged.");
    process.exit(2);
  }
}
const result = spawnSync(
  process.execPath,
  [
    resolve(root, "node_modules/supabase/dist/supabase.js"),
    "gen",
    "types",
    "--lang",
    "typescript",
    linked ? "--linked" : "--local",
    "--schema",
    "public,private",
  ],
  { cwd: root, encoding: "utf8", timeout: 60000 },
);

if (result.error || result.status !== 0 || !result.stdout?.includes("export type Database =")) {
  console.error("Database type generation failed; existing types were preserved. Check the database runtime or CLI authentication/link. No raw connection output was logged.");
  process.exitCode = result.status || 1;
} else {
  writeFileSync(resolve(root, "src/types/database.types.ts"), result.stdout, "utf8");
  console.log(`Generated database types from the ${linked ? "linked" : "local"} schema.`);
}
