import { createClient } from "@supabase/supabase-js";
import type { SupabasePublicConfig } from "../../src/lib/supabase/config-validation.ts";

export function classifySupabaseFailure(error: { code?: string } | null, status: number) {
  const code = error?.code ?? "";
  if (code === "42501" || status === 403) return "permission_denied";
  if (code === "PGRST106") return "schema_not_exposed";
  if (["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(code)) return "schema_mismatch";
  if (status === 401 || ["PGRST301", "PGRST302", "PGRST303"].includes(code)) return "authentication_failed";
  if (status === 0 || ["PGRST000", "PGRST001", "PGRST002"].includes(code) || status >= 500) return "connection_failed";
  return "request_failed";
}

type ProbeResult = {
  name: string;
  status: "passed" | "failed";
  outcome: string;
  httpStatus?: number;
  code?: string;
  rowsReturned?: number;
};

type ApiResult = { data: unknown; error: { code?: string } | null; status: number };

function failed(name: string, result: ApiResult): ProbeResult {
  const code = result.error?.code;
  return {
    name, status: "failed", outcome: classifySupabaseFailure(result.error, result.status),
    httpStatus: result.status,
    ...(code && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(code) ? { code } : {}),
  };
}

/** GET/HEAD only, anonymous only. Never returns raw database rows or error text. */
export async function probeSupabase(config: SupabasePublicConfig, transport: typeof fetch = fetch) {
  const client = createClient(config.url, config.key, {
    db: { retry: false },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => {
        const method = init?.method?.toUpperCase() ?? "GET";
        if (method !== "GET" && method !== "HEAD") throw new Error("read_only_probe");
        return transport(input, {
          ...init, cache: "no-store", redirect: "error",
          signal: AbortSignal.timeout(10_000),
        });
      },
    },
  });

  async function run(name: string, request: () => PromiseLike<ApiResult>, check: (result: ApiResult) => ProbeResult) {
    try {
      return check(await request());
    } catch {
      return { name, status: "failed", outcome: "connection_failed" } satisfies ProbeResult;
    }
  }

  const snapshots = ["site_content", "clubs", "events", "notices", "achievements", "media_assets"];
  const tableReads = await Promise.all(["localities", ...snapshots].map((table) => {
    const name = `public.${table}:read`;
    return run(name, () => table === "localities"
      ? client.from(table).select("id").eq("enabled", true).limit(1)
      : client.from(table).select(table === "site_content" ? "id,publication_state,content" : "id,publication_state")
        .eq("publication_state", "published").eq("is_archived", false).limit(1),
    (result) => result.error ? failed(name, result) : !Array.isArray(result.data)
      ? { name, status: "failed", outcome: "invalid_response" }
      : { name, status: "passed", outcome: result.data.length
        ? (table === "localities" ? "enabled_locality_rows_read" : "published_rows_read")
        : "query_succeeded_no_visible_rows", rowsReturned: result.data.length });
  }));

  const publicRpcs = await Promise.all([
    { name: "search_public_clubs", args: { p_query: "", p_locality_slug: null, p_page: 1, p_page_size: 1 } },
    { name: "search_public_events", args: { p_group: "upcoming", p_page: 1, p_page_size: 1 } },
    { name: "search_public_notices", args: { p_view: "current", p_page: 1, p_page_size: 1 } },
  ].map(({ name, args }) => run(name, () => client.rpc(name, args, { get: true }), (result) => {
    if (result.error) return failed(name, result);
    const data = result.data as { items?: unknown; totalCount?: unknown } | null;
    return data && Array.isArray(data.items) && typeof data.totalCount === "number"
      ? { name, status: "passed", outcome: "public_rpc_read", rowsReturned: data.items.length }
      : { name, status: "failed", outcome: "invalid_response" };
  })));

  const clock = await run("public_activity_now", () => client.rpc("public_activity_now", {}, { get: true }), (result) => {
    if (result.error) return failed("public_activity_now", result);
    return typeof result.data === "string" && Number.isFinite(Date.parse(result.data))
      ? { name: "public_activity_now", status: "passed", outcome: "database_clock_read" }
      : { name: "public_activity_now", status: "failed", outcome: "invalid_response" };
  });

  const unpublished = await Promise.all(snapshots.map((table) => {
    const name = `public.${table}:unpublished`;
    return run(name, () => client.from(table).select("id").neq("publication_state", "published").limit(1), (result) => {
      if (result.error) return failed(name, result);
      if (!Array.isArray(result.data)) return { name, status: "failed", outcome: "invalid_response" };
      return result.data.length
        ? { name, status: "failed", outcome: "unpublished_row_exposed" }
        : { name, status: "passed", outcome: "no_unpublished_rows_visible" };
    });
  }));

  const privateReads = await Promise.all([
    "content_entities", "content_revisions", "content_evidence", "staff_accounts", "media_objects", "audit_events",
  ].map((table) => {
    const name = `private.${table}:anonymous_denial`;
    // GET retains structured denial codes; limit 0 never downloads private rows.
    return run(name, () => client.schema("private").from(table).select("*").limit(0), (result) => {
      if (!result.error) return { name, status: "failed", outcome: "private_schema_accessible" };
      const category = classifySupabaseFailure(result.error, result.status);
      return category === "schema_not_exposed" || category === "permission_denied"
        ? { name, status: "passed", outcome: category }
        : failed(name, result);
    });
  }));

  const staffReads = await Promise.all([
    "get_my_staff_access", "admin_list_staff_access", "editor_list_club_revisions", "admin_read_site_settings",
  ].map((rpc) => {
    const name = `${rpc}:anonymous_denial`;
    return run(name, () => client.rpc(rpc, {}, { get: true }), (result) => {
      // Missing functions, invalid keys, and connection errors do not prove authorization.
      return result.error?.code === "42501"
        ? { name, status: "passed", outcome: "permission_denied" }
        : result.error ? failed(name, result) : { name, status: "failed", outcome: "staff_rpc_accessible_anonymously" };
    });
  }));

  const checks = [...tableReads, ...publicRpcs, clock, ...unpublished, ...privateReads, ...staffReads];
  return {
    liveDatabaseConnection: tableReads.some((check) => check.status === "passed") ? "verified" : "not_verified",
    publishedContent: tableReads.some((check) => check.outcome === "published_rows_read") ? "rows_read" : "not_verified_no_published_rows_read",
    readChecks: checks.every((check) => check.status === "passed") ? "passed" : "failed",
    migrations: "not_verified_requires_database_migration_history",
    accessPolicies: "partial_read_checks_only_requires_known_fixtures_and_authenticated_role_tests",
    staffPermissions: "not_verified_requires_non_staff_AAL1_AAL2_editor_admin_and_inactive_sessions",
    checks,
  };
}
