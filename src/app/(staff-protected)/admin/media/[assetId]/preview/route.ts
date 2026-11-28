import { z } from "zod";
import { api } from "../../../../../../../convex/_generated/api";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";

const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Vary": "Cookie" };
const missing = () => new Response(null, { status: 404, headers });

export async function GET(_request: Request, context: RouteContext<"/admin/media/[assetId]/preview">) {
  const params = z.object({ assetId: z.uuid() }).safeParse(await context.params);
  if (!params.success) return missing();
  const client = await getAuthenticatedConvexServerClient();
  if (!client) return missing();
  try {
    const url = await client.query(api.gallery.previewUrl, { assetId: params.data.assetId });
    if (!url) return missing();
    const response = await fetch(url, { cache: "no-store", redirect: "error" });
    if (!response.ok || !response.body) return missing();
    return new Response(response.body, { headers: { ...headers, "Content-Type": "image/webp" } });
  } catch { return missing(); }
}
