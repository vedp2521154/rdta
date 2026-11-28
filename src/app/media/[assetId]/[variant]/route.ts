import { z } from "zod";
import { getSupabaseMediaClient } from "@/lib/supabase/media-server";

const ParamsSchema = z.object({ assetId: z.uuid(), variant: z.enum(["small", "medium", "large"]) });
const responseHeaders = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function notFound() {
  return new Response(null, { status: 404, headers: responseHeaders });
}

export async function GET(_request: Request, context: RouteContext<"/media/[assetId]/[variant]">) {
  const params = ParamsSchema.safeParse(await context.params);
  if (!params.success) return notFound();

  const client = getSupabaseMediaClient();
  if (!client) return notFound();

  const { assetId, variant } = params.data;
  const media = await client.rpc("resolve_published_media_variant", { p_asset_id: assetId, p_variant: variant }).maybeSingle();
  if (media.error || !media.data) return notFound();

  const { object_path: path, byte_size: size } = media.data;
  try {
    const result = await client.storage.from("rdta-media").download(path).asStream();
    if (result.error || !result.data) return notFound();

    return new Response(result.data, {
      headers: { ...responseHeaders, "Content-Type": "image/webp", "Content-Length": String(size) },
    });
  } catch {
    return notFound();
  }
}
