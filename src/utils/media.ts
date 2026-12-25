/**
 * Resolve media values for the public site and admin previews.
 *
 * Absolute URLs and root-relative local assets pass through unchanged. A
 * relative B2 object key resolves through the same-origin Cloudflare Worker,
 * which redirects to a short-lived signed B2 URL. Set VITE_MEDIA_BASE_URL only
 * when intentionally using a public bucket.
 */
const MEDIA_BASE_URL = (import.meta.env.VITE_MEDIA_BASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "");
const SIGNED_MEDIA_ENDPOINT = (import.meta.env.VITE_MEDIA_SIGNED_ENDPOINT ?? "/api/media/download")
  .trim();

function isDirectUrl(value: string): boolean {
  return value.startsWith("/") || value.startsWith("data:") || /^(?:https?:)?\/\//i.test(value);
}

/** Excludes legacy bundled placeholder assets from public record listings. */
export function isPlaceholderMedia(key: string, url: string): boolean {
  const candidates = [key, url];
  try {
    const parsedUrl = new URL(url, "https://media.invalid");
    candidates.push(parsedUrl.pathname);
    parsedUrl.searchParams.forEach((value) => candidates.push(value));
  } catch {
    // Still check the original key and URL when a relative URL cannot be parsed.
  }

  return candidates.some((candidate) => {
    let decoded = candidate;
    try {
      decoded = decodeURIComponent(candidate);
    } catch {
      // Keep the original candidate when it contains invalid percent escapes.
    }
    return /(?:^|\/)placeholders(?:\/|$)/i.test(candidate) || /(?:^|\/)placeholders(?:\/|$)/i.test(decoded);
  });
}

function signedMediaUrl(value: string, download: boolean): string {
  const separator = SIGNED_MEDIA_ENDPOINT.includes("?") ? "&" : "?";
  return SIGNED_MEDIA_ENDPOINT + separator + "key=" + encodeURIComponent(value) + (download ? "&download=1" : "");
}

export function mediaUrl(key: string | null | undefined): string | null {
  const value = key?.trim() ?? "";
  if (value === "") return null;
  if (isDirectUrl(value)) return value;

  if (MEDIA_BASE_URL !== "") {
    const encodedKey = value.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
    return MEDIA_BASE_URL + "/" + encodedKey;
  }
  return signedMediaUrl(value, false);
}

/** Returns a short-lived signed-download route for a B2 key. */
export function mediaDownloadUrl(key: string | null | undefined): string | null {
  const value = key?.trim() ?? "";
  if (value === "") return null;
  if (isDirectUrl(value)) return value;
  if (MEDIA_BASE_URL !== "") return mediaUrl(value);
  return signedMediaUrl(value, true);
}
