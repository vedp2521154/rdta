const INTERNAL_DESTINATIONS = new Set([
  "/admin",
  "/admin/staff",
  "/admin/mfa",
  "/admin/recovery",
]);

export function safeReturnPath(value: string | null | undefined, fallback = "/admin") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }

  const path = value.split(/[?#]/, 1)[0];
  return INTERNAL_DESTINATIONS.has(path) ? path : fallback;
}

const VISITOR_DESTINATIONS = new Set(["/member"]);

/**
 * Visitor authentication is deliberately limited to the existing member landing
 * route until approved registered-only content routes are introduced.
 */
export function safeVisitorReturnPath(value: string | null | undefined, fallback = "/member") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }

  const path = value.split(/[?#]/, 1)[0];
  return VISITOR_DESTINATIONS.has(path) ? path : fallback;
}

export function getSiteOrigin() {
  const configured = process.env.SITE_URL?.trim();
  const value = configured || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");

  if (!value) return null;

  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    if (url.pathname !== "/" || url.search || url.hash) return null;
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function authCallbackUrl(next: string) {
  const origin = getSiteOrigin();
  if (!origin) return null;
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("next", safeReturnPath(next, "/admin/recovery"));
  return url.toString();
}

export function visitorAuthCallbackUrl(next: string) {
  const origin = getSiteOrigin();
  if (!origin) return null;
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("flow", "visitor");
  url.searchParams.set("next", safeVisitorReturnPath(next));
  return url.toString();
}
