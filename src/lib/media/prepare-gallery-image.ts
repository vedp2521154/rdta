import { createHash } from "node:crypto";
import sharp from "sharp";
import { MAX_GALLERY_ORIGINAL_BYTES } from "../domain/gallery-upload.ts";

const MAX_PIXELS = 12_000_000;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const FORMATS = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" } as const;

export const GALLERY_VARIANT_DIMENSIONS = { small: 480, medium: 960, large: 1600 } as const;

export class GalleryImageRejected extends Error {}

function checkImageHeader(bytes: Buffer, format: typeof FORMATS[keyof typeof FORMATS]) {
  if (format === "jpeg") return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (format === "webp") return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return false;

  // Some PNG decoders show only the first frame of APNG. Inspect the chunk headers before decoding.
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const end = offset + 12 + bytes.readUInt32BE(offset);
    if (end > bytes.length) return false;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "acTL") return false;
    if (type === "IEND") return end === bytes.length;
    offset = end;
  }
  return false;
}

function sha256(bytes: Uint8Array) { return createHash("sha256").update(bytes).digest("hex"); }

export async function prepareGalleryImage(bytes: Buffer, declaredMime: keyof typeof FORMATS) {
  const format = FORMATS[declaredMime];
  if (bytes.length === 0 || bytes.length > MAX_GALLERY_ORIGINAL_BYTES || !checkImageHeader(bytes, format)) {
    throw new GalleryImageRejected("Photo signature does not match the declared format.");
  }

  const image = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: "warning", animated: false });
  try {
    const metadata = await image.metadata();
    const { width, height, pages } = metadata;
    if (metadata.format !== format || (pages ?? 1) !== 1 || !width || !height || width > 12000 || height > 12000 || width * height > MAX_PIXELS) {
      throw new GalleryImageRejected("Only still images within the size limits can be used.");
    }

    const variants = [];
    for (const [name, size] of Object.entries(GALLERY_VARIANT_DIMENSIONS)) {
      const { data, info } = await image.clone().autoOrient()
        .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 }).timeout({ seconds: 10 }).toUint8Array();
      if (data.byteLength > MAX_GALLERY_ORIGINAL_BYTES) throw new GalleryImageRejected("Processed image exceeds the size limit.");
      variants.push({ name, data, details: { width: info.width, height: info.height, size: data.byteLength, sha256: sha256(data) } });
    }
    return { original: { width, height, sha256: sha256(bytes) }, variants };
  } catch (error) {
    if (error instanceof GalleryImageRejected) throw error;
    throw new GalleryImageRejected("Photo could not be safely decoded and processed.", { cause: error });
  } finally {
    image.destroy();
  }
}
