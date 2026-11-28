import { z } from "zod";

export const GALLERY_ORIGINAL_BUCKET = "rdta-media-originals";
export const GALLERY_DERIVATIVE_BUCKET = "rdta-media";
export const GALLERY_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_GALLERY_ORIGINAL_BYTES = 6 * 1024 * 1024;
export const GALLERY_CATEGORIES = ["association", "club", "event", "achievement", "general"] as const;

export const GalleryRegistrationSchema = z.object({
  requestId: z.uuid(),
  title: z.string().trim().min(1).max(180),
  caption: z.string().trim().max(1000),
  altText: z.string().trim().min(1).max(500),
  category: z.enum(GALLERY_CATEGORIES),
  sourceNote: z.string().trim().min(1).max(1000),
  mimeType: z.enum(GALLERY_IMAGE_TYPES),
  byteSize: z.number().int().positive().max(MAX_GALLERY_ORIGINAL_BYTES),
}).strict();

export const GalleryUploadTicketSchema = z.object({ assetId: z.uuid(), path: z.string(), uploadUrl: z.url() })
  .refine(({ assetId, path }) => path === `${assetId}/original`);
