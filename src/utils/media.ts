/**
 * Resolve a media key to a browser URL.
 *
 * - Absolute URLs, root-relative local paths ("/placeholders/..."), and data
 *   URLs are returned as-is.
 * - Relative keys ("images/portrait.webp") are joined to the public Backblaze
 *   B2 bucket / CDN base from VITE_MEDIA_BASE_URL. No credentials belong here.
 * - Returns null when the key is empty or cannot be resolved, so callers can
 *   hide the element instead of rendering a broken asset.
 *
 * Keys and URLs come from developer-authored content (src/content/site.ts),
 * which is trusted input. Do not feed untrusted user input to mediaUrl().
 */
const MEDIA_BASE_URL = (import.meta.env.VITE_MEDIA_BASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

export function mediaUrl(key: string | null | undefined): string | null {
  const value = key?.trim() ?? "";
  if (value === "") return null;

  if (
    value.startsWith("/") ||
    value.startsWith("data:") ||
    /^(?:https?:)?\/\//i.test(value)
  ) {
    return value;
  }

  if (MEDIA_BASE_URL === "") return null;

  const encodedKey = value
    .replace(/^\/+/, "")
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  return `${MEDIA_BASE_URL}/${encodedKey}`;
}
