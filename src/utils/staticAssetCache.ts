/** Vite emits content-hashed files under /assets/. */
const HASHED_ASSET = /^\/assets\/[^/]+-[A-Za-z0-9_-]{8}\.(?:js|css|woff2?|ttf|svg|png|jpe?g|webp|avif)$/i;

/** Cache only successful static responses. HTML must be checked for new builds. */
export function staticAssetCacheControl(request: Request, response: Response): string | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (response.status !== 200 && response.status !== 304) return null;

  const { pathname } = new URL(request.url);
  const contentType = response.headers.get("Content-Type") ?? "";
  if (contentType.toLowerCase().includes("text/html")) return "no-cache";
  if (HASHED_ASSET.test(pathname)) return "public, max-age=31536000, immutable";
  return "no-cache";
}
