import { convexAuthServer } from "@/lib/serverAuth";

const fallbackDestination = "/";
const allowedDestinations = new Set([
  "/",
  "/member/sign-in?notice=signedout",
]);
function isLocalDevelopmentHost(host: string) {
  const match = /^(localhost|127\.0\.0\.1)(?::(\d{1,5}))?$/.exec(host);
  if (!match) return false;
  const port = match[2];
  return !port || (Number(port) > 0 && Number(port) <= 65_535);
}

function withTrustedLocalOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host")?.toLowerCase();
  const fetchSite = request.headers.get("sec-fetch-site");

  if (
    process.env.NODE_ENV !== "development" ||
    origin !== "null" ||
    fetchSite !== "same-origin" ||
    !host ||
    !isLocalDevelopmentHost(host)
  ) {
    return request;
  }

  // Some embedded local browsers send Origin: null for same-origin form POSTs.
  // Trust only the exact localhost hosts with browser same-origin metadata.
  const headers = new Headers(request.headers);
  headers.set("origin", `http://${host}`);
  // Convex Auth's sign-out handler only reads request headers, so pass a small
  // compatible request object instead of re-wrapping Next's Request subclass.
  return { headers } as Request;
}

export async function POST(request: Request) {
  const authRequest = withTrustedLocalOrigin(request);
  let destination = fallbackDestination;

  try {
    const formData = await request.formData();
    const requestedDestination = formData.get("next");
    if (typeof requestedDestination === "string" && allowedDestinations.has(requestedDestination)) {
      destination = requestedDestination;
    }
  } catch {
    // If the request has no form body, finish sign-out and return to staff sign-in.
  }

  const signOutResponse = await convexAuthServer.signOutHandler(authRequest);
  if (!signOutResponse.ok) return signOutResponse;

  const redirectResponse = new Response(null, {
    status: 303,
    headers: {
      // Keep this relative: Next may expose its wildcard bind host (0.0.0.0)
      // as request.url, which is not a browser-reachable redirect destination.
      Location: destination,
      "Cache-Control": "no-store",
    },
  });

  // Preserve each cookie-clearing header from Convex Auth on the redirect response.
  const authHeaders = signOutResponse.headers as Headers & { getSetCookie?: () => string[] };
  const clearedCookies = authHeaders.getSetCookie?.() ?? [];
  for (const cookie of clearedCookies) {
    redirectResponse.headers.append("Set-Cookie", cookie);
  }

  return redirectResponse;
}
