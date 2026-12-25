export type MediaUploadCategory = "profile" | "passport" | "resume" | "hero";
export type MediaContentType = "image/jpeg" | "image/png" | "image/webp" | "image/avif" | "application/pdf";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_RESUME_BYTES = 10 * 1024 * 1024;

export class MediaPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaPolicyError";
  }
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/** Detect a supported media format from file contents, ignoring filename and browser MIME. */
export function detectMediaContentType(bytes: Uint8Array): MediaContentType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && ascii(bytes, 1, 7) === "PNG\r\n\u001a\n"
  ) {
    return "image/png";
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    return "image/webp";
  }
  if (bytes.length >= 16 && ascii(bytes, 4, 4) === "ftyp") {
    const majorBrand = ascii(bytes, 8, 4);
    if (majorBrand === "avif" || majorBrand === "avis") return "image/avif";
    for (let offset = 16; offset + 4 <= bytes.length; offset += 4) {
      const compatibleBrand = ascii(bytes, offset, 4);
      if (compatibleBrand === "avif" || compatibleBrand === "avis") return "image/avif";
    }
  }
  if (bytes.length >= 5 && ascii(bytes, 0, 5) === "%PDF-") return "application/pdf";
  return null;
}

/** Checks size and detected format for an upload; the supplied MIME is never trusted. */
export function validateMediaHeader(
  header: Uint8Array,
  size: number,
  category: MediaUploadCategory,
): MediaContentType {
  const maxBytes = category === "resume" ? MAX_RESUME_BYTES : MAX_IMAGE_BYTES;
  if (!Number.isSafeInteger(size) || size <= 0 || size > maxBytes) {
    throw new MediaPolicyError(
      category === "resume"
        ? "Choose a PDF file up to 10 MiB."
        : "Choose a JPEG, PNG, WebP, or AVIF image up to 5 MiB.",
    );
  }

  const detected = detectMediaContentType(header);
  const isValid = category === "resume"
    ? detected === "application/pdf"
    : detected !== null && detected !== "application/pdf";
  if (!isValid || detected === null) {
    throw new MediaPolicyError(
      category === "resume"
        ? "The file contents are not a valid PDF. Choose a PDF file."
        : "The file contents are not a supported image. Choose a JPEG, PNG, WebP, or AVIF image.",
    );
  }
  return detected;
}
