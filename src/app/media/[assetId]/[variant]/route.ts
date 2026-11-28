import { z } from "zod";
import { api } from "../../../../../convex/_generated/api";
import { safeConvexQuery } from "@/lib/convex/server";

const ParamsSchema = z.object({ assetId: z.uuid(), variant: z.enum(["small", "medium", "large"]) });
const responseHeaders = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function notFound() {
  return new Response(null, { status: 404, headers: responseHeaders });
}

export async function GET(_request: Request, context: RouteContext<"/media/[assetId]/[variant]">) {
  const params = ParamsSchema.safeParse(await context.params);
  if (!params.success) return notFound();

  const { assetId, variant } = params.data;
  const url = await safeConvexQuery((client) => client.query(api.public.mediaUrl, { id: assetId, variant }));
  if (!url) return notFound();
  try {
    const result = await fetch(url, { cache: "no-store", redirect: "error" });
    if (!result.ok || !result.body) return notFound();
    return new Response(result.body, { headers: { ...responseHeaders, "Content-Type": "image/webp" } });
  } catch {
    return notFound();
  }
}
