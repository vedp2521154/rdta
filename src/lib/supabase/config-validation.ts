export type SupabasePublicConfig = { url: string; key: string };

export type SupabaseConfigIssue =
  | "missing_url"
  | "missing_publishable_key"
  | "invalid_url"
  | "invalid_publishable_key";

export type SupabaseConfigResult =
  | { status: "ready"; config: SupabasePublicConfig }
  | { status: "missing" | "invalid"; issues: SupabaseConfigIssue[] };

function isPublicKey(key: string) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  // Local/legacy anon JWTs are supported. This checks the key type only;
  // the provider must still authenticate it. Never accept service-role/user JWTs.
  const parts = key.split(".");
  if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) return false;
  try {
    const payload: unknown = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload === "object" && payload !== null && "role" in payload && payload.role === "anon";
  } catch {
    return false;
  }
}

/** Returns fixed issue codes, never credential values or parser exception text. */
export function validateSupabasePublicConfig(
  rawUrl: string | undefined,
  rawKey: string | undefined,
): SupabaseConfigResult {
  const urlValue = rawUrl?.trim();
  const key = rawKey?.trim();
  const issues: SupabaseConfigIssue[] = [];
  if (!urlValue) issues.push("missing_url");
  if (!key) issues.push("missing_publishable_key");

  let origin: string | undefined;
  if (urlValue) {
    try {
      const url = new URL(urlValue);
      const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
        url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
        issues.push("invalid_url");
      } else {
        origin = url.origin;
      }
    } catch {
      issues.push("invalid_url");
    }
  }
  if (key && !isPublicKey(key)) issues.push("invalid_publishable_key");
  return issues.length
    ? { status: issues.some((issue) => issue.startsWith("invalid_")) ? "invalid" : "missing", issues }
    : { status: "ready", config: { url: origin!, key: key! } };
}
