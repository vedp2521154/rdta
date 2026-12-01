import { api } from "../../../../convex/_generated/api";
import { getAuthenticatedConvexServerClient, getConvexServerClient } from "@/lib/convex/server";

const responseHeaders = { "Cache-Control": "private, no-store, max-age=0" };
const sessionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  const convex = await getAuthenticatedConvexServerClient();
  if (!convex) return Response.json({ error: "Sign in required." }, { status: 401, headers: responseHeaders });

  try {
    const result = await convex.query(api.liveVisitors.activeCount, {});
    return Response.json(result, { headers: responseHeaders });
  } catch (error) {
    const detail = error instanceof Error
      ? { name: error.name, message: error.message.slice(0, 300) }
      : { name: "UnknownError", message: "Non-error value thrown" };
    console.error("[live-visitors] active count query failed", detail);
    return Response.json({ error: "Live visitor count is unavailable." }, { status: 503, headers: responseHeaders });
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
  if (!body || typeof body !== "object" || !("sessionId" in body)) {
    return Response.json({ error: "Invalid visitor session." }, { status: 400, headers: responseHeaders });
  }

  const { sessionId, action } = body as { sessionId?: unknown; action?: unknown };
  if (typeof sessionId !== "string" || !sessionIdPattern.test(sessionId)) {
    return Response.json({ error: "Invalid visitor session." }, { status: 400, headers: responseHeaders });
  }
  if (action !== undefined && action !== "leave") {
    return Response.json({ error: "Invalid action." }, { status: 400, headers: responseHeaders });
  }

  const convex = getConvexServerClient();
  if (!convex) return Response.json({ error: "Live visitor count is unavailable." }, { status: 503, headers: responseHeaders });

  try {
    if (action === "leave") await convex.mutation(api.liveVisitors.leave, { sessionId });
    else await convex.mutation(api.liveVisitors.heartbeat, { sessionId });
    return new Response(null, { status: 204, headers: responseHeaders });
  } catch {
    return Response.json({ error: "Live visitor count is unavailable." }, { status: 503, headers: responseHeaders });
  }
}
