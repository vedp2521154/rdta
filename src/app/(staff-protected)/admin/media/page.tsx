import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { GalleryUploadForm } from "@/components/admin/gallery-upload-form";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { processGalleryUpload } from "@/lib/data/admin/gallery-processing-actions";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../../convex/_generated/api";

export const metadata: Metadata = { title: "Gallery uploads", robots: { index: false, follow: false } };
export const maxDuration = 60;

const uploadState = z.enum(["uploaded", "expired", "waiting", "processing", "ready", "failed", "rejected"]);
const uploadStatus: Record<z.infer<typeof uploadState>, string> = {
  uploaded: "Ready to process",
  expired: "Reservation expired",
  waiting: "Waiting for file",
  processing: "Processing",
  ready: "Ready for review",
  failed: "Processing failed",
  rejected: "File rejected",
};

const Uploads = z.array(z.object({
  asset_id: z.string(), title: z.string(), state: uploadState,
}));

const processingFeedback = z.enum(["ready", "failed", "busy", "rejected", "missing", "unavailable", "unknown"]);
const feedback = {
  ready: "Photo processed. Open its private preview below.",
  failed: "Processing failed. You can retry from your uploads.",
  busy: "Another photo is processing. Try again in a moment.",
  rejected: "This file could not be used. Choose a still JPEG, PNG or WebP photo up to 12 megapixels.",
  missing: "This photo is unavailable. Refresh your uploads and try again.",
  unavailable: "Photo processing is currently unavailable.",
  unknown: "The processing result could not be confirmed. Refresh your uploads to check its status.",
};

export default async function AdminMediaPage({ searchParams }: PageProps<"/admin/media">) {
  const { staff } = await requireStaffCapability("content:draft");
  const client = await getAuthenticatedConvexServerClient();
  let result: unknown = null;
  try { if (client) result = await client.query(api.gallery.myUploads, {}); } catch { result = null; }
  const uploads = Uploads.safeParse(result);
  const processingResult = processingFeedback.safeParse((await searchParams).result);
  const processingConfigured = client !== null;

  return (
    <section className="editorial-page">
      <h1>Gallery uploads</h1>
      <p className="intro-copy">Store original JPEG, PNG or WebP photos up to 6 MiB for gallery review. Uploaded originals stay private.</p>
      {staff.role === "admin" && <p><Link className="text-link" href="/admin/media/review">Review gallery photos</Link></p>}
      {processingResult.success && <p className="form-message" data-kind={processingResult.data === "ready" ? "success" : "warning"} role="status">{feedback[processingResult.data]}</p>}
      {uploads.success ? <>
        {!processingConfigured && <p className="form-message" data-kind="warning" role="status">You can upload originals privately. Photo processing and previews will be available after the site maintainer configures the media service.</p>}
        <GalleryUploadForm />
        <h2>Your recent uploads</h2>
        {uploads.data.length > 0 ? <ul>{uploads.data.map(upload => (
          <li key={upload.asset_id}>
            <p>{upload.title} · {uploadStatus[upload.state]}</p>
            {(upload.state === "uploaded" || upload.state === "failed") && (
              <form action={processGalleryUpload}>
                <input type="hidden" name="assetId" value={upload.asset_id} />
                <PendingSubmitButton className="button-secondary" pendingLabel="Processing photo…" disabled={!processingConfigured}>
                  {upload.state === "failed" ? "Retry processing" : "Process photo"}
                </PendingSubmitButton>
              </form>
            )}
            {upload.state === "ready" && processingConfigured && <a href={`/admin/media/${upload.asset_id}/preview`} aria-label={`Open private preview of ${upload.title}`}>Open private preview</a>}
          </li>
        ))}</ul> : <p>You have no uploads yet.</p>}
      </> : <p className="form-message" data-kind="warning" role="status">Private gallery storage is unavailable. Contact the site administrator.</p>}
    </section>
  );
}
