"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { GALLERY_CATEGORIES, GALLERY_IMAGE_TYPES, MAX_GALLERY_ORIGINAL_BYTES } from "@/lib/domain/gallery-upload";
import { confirmGalleryUpload, registerGalleryUpload } from "@/lib/data/admin/gallery-upload-actions";

export function GalleryUploadForm() {
  const router = useRouter();
  const requestId = useRef<string | null>(null);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const file = fields.get("photo");
    if (!(file instanceof File) || !GALLERY_IMAGE_TYPES.some(type => type === file.type) || file.size < 1 || file.size > MAX_GALLERY_ORIGINAL_BYTES) {
      setFeedback({ kind: "error", text: "Choose a JPEG, PNG or WebP file up to 6 MiB." });
      return;
    }

    submitting.current = true;
    setPending(true);
    setFeedback(null);
    try {
      requestId.current ??= crypto.randomUUID();
      const result = await registerGalleryUpload({
        requestId: requestId.current,
        title: fields.get("title"), caption: fields.get("caption"), altText: fields.get("altText"),
        category: fields.get("category"), sourceNote: fields.get("sourceNote"), mimeType: file.type, byteSize: file.size,
      });
      if (!result.ticket) {
        setFeedback({ kind: "error", text: result.error });
        return;
      }

      const uploaded = await fetch(result.ticket.uploadUrl, { method: "POST", headers: { "Content-Type": file.type }, body: file });
      if (!uploaded.ok) {
        setFeedback({ kind: "error", text: "The upload could not be confirmed. Check your recent uploads before retrying." });
        router.refresh();
        return;
      }
      const response: unknown = await uploaded.json();
      const storageId = response && typeof response === "object" && "storageId" in response && typeof response.storageId === "string" ? response.storageId : null;
      if (!storageId || !(await confirmGalleryUpload(result.ticket.assetId, storageId)).ok) {
        setFeedback({ kind: "error", text: "The upload could not be confirmed. Check your recent uploads before retrying." });
        router.refresh();
        return;
      }

      form.reset();
      requestId.current = null;
      setFeedback({ kind: "success", text: "Original stored privately. It is awaiting processing." });
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "The upload was interrupted. Check your recent uploads before retrying." });
      router.refresh();
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <form className="editorial-form" method="post" onSubmit={upload} onChange={() => { requestId.current = null; }}>
      {feedback && <p className="form-message" data-kind={feedback.kind} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</p>}
      <fieldset disabled={pending} className="form-stack">
        <legend>Upload an original</legend>
        <label className="form-field"><span>Photo</span><input className="form-control" type="file" name="photo" accept={GALLERY_IMAGE_TYPES.join(",")} required /></label>
        <label className="form-field"><span>Title</span><input className="form-control" name="title" maxLength={180} required /></label>
        <label className="form-field"><span>Caption (optional)</span><textarea className="form-control" name="caption" rows={2} maxLength={1000} /></label>
        <label className="form-field"><span>Image description for screen readers</span><input className="form-control" name="altText" maxLength={500} required /></label>
        <label className="form-field"><span>Category</span><select className="form-control" name="category" defaultValue="association">{GALLERY_CATEGORIES.map(category => <option key={category} value={category}>{category[0].toUpperCase() + category.slice(1)}</option>)}</select></label>
        <label className="form-field"><span>Private source note</span><textarea className="form-control" name="sourceNote" rows={2} maxLength={1000} required /><small>Record where the original came from and where permission is documented.</small></label>
        <div className="action-row"><button className="button-primary" type="submit">{pending ? "Uploading…" : "Upload privately"}</button></div>
      </fieldset>
    </form>
  );
}
