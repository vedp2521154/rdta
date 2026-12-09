import { api } from "../../../../convex/_generated/api";
import { getAuthenticatedConvexServerClient, getConvexServerClient } from "@/lib/convex/server";

const responseHeaders = { "Cache-Control": "private, no-store, max-age=0" };
const publicPages = new Set([
  "/",
  "/about",
  "/achievements",
  "/clubs",
  "/contact",
  "/events",
  "/gallery",
  "/notices",
  "/privacy",
]);

function normalizePublicPath(path: unknown): string | null {
  if (typeof path !== "string" || path.length > 180) return null;
  if (publicPages.has(path)) return path;
  const detail = /^\/(clubs|events|achievements|notices)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(path);
  return detail ? `/${detail[1]}/[detail]` : null;
}

export async function GET() {
  const convex = await getAuthenticatedConvexServerClient();
  if (!convex) return Response.json({ error: "Sign in required." }, { status: 401, headers: responseHeaders });

  try {
    const result = await convex.query(api.pageVisits.summary, {});
    return Response.json(result, { headers: responseHeaders });
  } catch {
    return Response.json({ error: "Page view summary is unavailable." }, { status: 503, headers: responseHeaders });
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Invalid request origin." }, { status: 403, headers: responseHeaders });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 256) return Response.json({ error: "Invalid request." }, { status: 413, headers: responseHeaders });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400, headers: responseHeaders });
  }
  if (!body || typeof body !== "object" || !("path" in body)) {
    return Response.json({ error: "Invalid page view." }, { status: 400, headers: responseHeaders });
  }

  const path = normalizePublicPath((body as { path?: unknown }).path);
  if (!path) return Response.json({ error: "Invalid public page." }, { status: 400, headers: responseHeaders });

  const convex = getConvexServerClient();
  if (!convex) return Response.json({ error: "Page view tracking is unavailable." }, { status: 503, headers: responseHeaders });

  try {
    await convex.mutation(api.pageVisits.record, { path });
    return new Response(null, { status: 204, headers: responseHeaders });
  } catch {
    return Response.json({ error: "Page view tracking is unavailable." }, { status: 503, headers: responseHeaders });
  }
}
