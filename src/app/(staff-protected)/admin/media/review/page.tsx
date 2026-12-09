import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { PendingSubmitButton } from "@/components/admin/pending-submit-button";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { approveGalleryMedia, setGalleryMediaVisibility, withdrawGalleryMedia } from "@/lib/data/admin/gallery-review-actions";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../../../convex/_generated/api";

export const metadata: Metadata = { title: "Gallery review", robots: { index: false, follow: false } };

const reviewStatus = z.enum(["ready", "published"]);
const reviewPage = z.string().regex(/^[1-9]\d{0,4}$/).transform(Number).pipe(z.number().max(10000));
const reviewRows = z.array(z.object({
  asset_id: z.uuid(),
  processing_id: z.uuid().nullable(),
  public_version: z.number().int().positive().nullable(),
  gallery_hidden: z.boolean(),
  title: z.string(),
  caption: z.string().nullable(),
  alt_text: z.string(),
  category: z.string(),
  source_note: z.string().nullable(),
}));
const reviewResult = z.enum(["published", "withdrawn", "gallery-hidden", "gallery-visible", "invalid", "unavailable", "changed"]);
const feedback = {
  published: "Photo approved and published in the gallery.",
  withdrawn: "Photo removed from the public gallery.",
  "gallery-hidden": "Photo hidden from the gallery. Its published media remains available to other pages.",
  "gallery-visible": "Photo shown in the gallery again.",
  invalid: "Enter a short note and try again.",
  unavailable: "The update could not be confirmed. Check the photo’s status before retrying.",
  changed: "This photo is no longer in the expected state. Check the current list.",
};

export default async function GalleryReviewPage({ searchParams }: PageProps<"/admin/media/review">) {
  await requireStaffCapability("content:publish");
  const query = await searchParams;
  const status = reviewStatus.safeParse(query.status).data ?? "ready";
  const page = reviewPage.safeParse(query.page).data ?? 1;
  const notice = reviewResult.safeParse(query.result);
  const client = await getAuthenticatedConvexServerClient();
  let result: unknown = null;
  try { if (client) result = await client.query(api.gallery.listForReview, { status, page }); } catch { result = null; }
  const photos = reviewRows.safeParse(result);

  return (
    <section className="editorial-page">
      <Link className="text-link" href="/admin/media">Gallery uploads</Link>
      <h1>Gallery review</h1>
      <nav aria-label="Gallery review status" className="action-row">
        <Link className="text-link" href="/admin/media/review" aria-current={status === "ready" ? "page" : undefined}>Ready to review</Link>
        <Link className="text-link" href="/admin/media/review?status=published" aria-current={status === "published" ? "page" : undefined}>Published photos</Link>
      </nav>
      {notice.success && (
        <p className="form-message" role="status" data-kind={["published", "withdrawn", "gallery-hidden", "gallery-visible"].includes(notice.data) ? "success" : "warning"}>{feedback[notice.data]}</p>
      )}
      {!photos.success ? (
        <p className="form-message" data-kind="warning" role="status">Gallery review is unavailable.</p>
      ) : (
        <>
          {photos.data.length === 0 && <p>{status === "ready" ? "No photos are ready for review." : "No published photos on this page."}</p>}
          {photos.data.slice(0, 25).map(photo => (
            <article key={photo.asset_id} className="admin-review-panel">
              <h2>{photo.title}</h2>
              {photo.processing_id && <a className="text-link" href={`/admin/media/${photo.asset_id}/preview`} target="_blank" rel="noopener noreferrer">Open private preview (new tab)</a>}
              <dl>
                <dt>Category</dt><dd>{photo.category}</dd>
                <dt>Alt text</dt><dd>{photo.alt_text}</dd>
                {photo.caption && <><dt>Caption</dt><dd>{photo.caption}</dd></>}
                {photo.source_note && <><dt>Private source note</dt><dd>{photo.source_note}</dd></>}
              </dl>
              {photo.public_version === null ? photo.processing_id ? (
                <form action={approveGalleryMedia}>
                  <input type="hidden" name="assetId" value={photo.asset_id} />
                  <input type="hidden" name="processingId" value={photo.processing_id} />
                  <label className="form-field">
                    <span>Private permission record</span>
                    <textarea className="form-control" name="note" rows={2} maxLength={1000} required />
                    <small>Record who authorized public use and where it is documented. Include approval for any use as a logo or on club, event or achievement pages. For identifiable minors, include the guardian permission record.</small>
                  </label>
                  <PendingSubmitButton className="button-primary" pendingLabel="Publishing…">Approve and publish</PendingSubmitButton>
                </form>
              ) : <p className="form-message" data-kind="warning" role="status">A processing record is unavailable for this photo.</p> : (
                <>
                  {photo.gallery_hidden && <p className="form-message" role="status">Hidden from the gallery; this published photo can still be used on other pages.</p>}
                  <form action={setGalleryMediaVisibility}>
                    <input type="hidden" name="assetId" value={photo.asset_id} />
                    <input type="hidden" name="publicVersion" value={photo.public_version} />
                    <input type="hidden" name="visible" value={photo.gallery_hidden ? "true" : "false"} />
                    <label className="form-field">
                      <span>Private gallery visibility note</span>
                      <textarea className="form-control" name="note" rows={2} maxLength={1000} required />
                      <small>Hides only this gallery listing. The published image remains available to other pages.</small>
                    </label>
                    <PendingSubmitButton className="button-secondary" pendingLabel={photo.gallery_hidden ? "Showing…" : "Hiding…"}>
                      {photo.gallery_hidden ? "Show in gallery" : "Hide from gallery"}
                    </PendingSubmitButton>
                  </form>
                  <form action={withdrawGalleryMedia}>
                    <input type="hidden" name="assetId" value={photo.asset_id} />
                    <input type="hidden" name="publicVersion" value={photo.public_version} />
                    <label className="form-field">
                      <span>Private full unpublish reason</span>
                      <textarea className="form-control" name="note" rows={2} maxLength={1000} required />
                      <small>Unpublishing removes this media from all public pages that use it. Use “Hide from gallery” to keep other page uses available.</small>
                    </label>
                    <PendingSubmitButton className="button-secondary" pendingLabel="Unpublishing…">Unpublish everywhere</PendingSubmitButton>
                  </form>
                </>
              )}
            </article>
          ))}
          {(page > 1 || (photos.data.length > 25 && page < 10000)) && (
            <nav className="action-row" aria-label="Gallery review pages">
              {page > 1 && <Link href={`/admin/media/review?status=${status}&page=${page - 1}`}>Previous page</Link>}
              {photos.data.length > 25 && page < 10000 && <Link href={`/admin/media/review?status=${status}&page=${page + 1}`}>Next page</Link>}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
