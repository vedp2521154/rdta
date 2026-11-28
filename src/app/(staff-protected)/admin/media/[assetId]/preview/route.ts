import { z } from "zod";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { GALLERY_DERIVATIVE_BUCKET } from "@/lib/domain/gallery-upload";
import { getSupabaseMediaClient } from "@/lib/supabase/media-server";

const responseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function notFound() {
  return new Response(null, { status: 404, headers: responseHeaders });
}

export async function GET(_request: Request, { params }: RouteContext<"/admin/media/[assetId]/preview">) {
  const { identity } = await requireStaffCapability("content:draft");
  const parsed = z.uuid().safeParse((await params).assetId);
  const client = getSupabaseMediaClient();
  if (!parsed.success || !client) return notFound();

  const assetId = parsed.data.toLowerCase();
  try {
    const { data: path, error } = await client.rpc("read_gallery_preview_path", { p_asset_id: assetId, p_viewer_id: identity.userId });
    if (error || typeof path !== "string") return notFound();

    const attempt = path.split("/")[2];
    if (!z.uuid().safeParse(attempt).success || path !== `${assetId}/processed/${attempt}/medium.webp`) return notFound();

    const result = await client.storage.from(GALLERY_DERIVATIVE_BUCKET).download(path).asStream();
    if (result.error || !result.data) return notFound();

    return new Response(result.data, { headers: { ...responseHeaders, "Content-Type": "image/webp" } });
  } catch {
    return notFound();
  }
}
