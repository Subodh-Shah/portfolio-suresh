import { appLog } from "./appLog";

// Only public preview images use this cache. Download requests always bypass it.
export const PUBLIC_IMAGE_CACHE_TTL_MS = 5 * 60_000;
const CACHE_NAME = "portfolio-public-images-v1";
const MAX_ENTRIES = 12;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_CACHE_BYTES = 24 * 1024 * 1024;
const SAVED_AT = "x-portfolio-cached-at";
const SIZE = "x-portfolio-cached-size";
const pending = new Map<string, Promise<Blob | null>>();
let writes: Promise<void> = Promise.resolve();
let retryFetchAfter = 0;

export function isCacheablePublicImage(src: string, origin: string): boolean {
  try {
    const url = new URL(src, origin);
    return url.origin === origin && url.pathname === "/api/media/download" &&
      !!url.searchParams.get("key") && [...url.searchParams.keys()].every((key) => key === "key");
  } catch {
    return false;
  }
}

export function isFreshPublicImage(savedAt: number, now: number): boolean {
  return Number.isFinite(savedAt) && savedAt > 0 && now >= savedAt && now - savedAt < PUBLIC_IMAGE_CACHE_TTL_MS;
}

async function trimCache(cache: Cache): Promise<void> {
  const entries: { request: Request; savedAt: number; size: number }[] = [];
  for (const request of await cache.keys()) {
    const response = await cache.match(request);
    if (!response) continue;
    const savedAt = Number(response.headers.get(SAVED_AT));
    const size = Number(response.headers.get(SIZE));
    if (!isFreshPublicImage(savedAt, Date.now()) || size <= 0 || size > MAX_IMAGE_BYTES) {
      await cache.delete(request);
    } else {
      entries.push({ request, savedAt, size });
    }
  }
  entries.sort((a, b) => b.savedAt - a.savedAt);
  let total = 0;
  for (const [index, entry] of entries.entries()) {
    total += entry.size;
    if (index >= MAX_ENTRIES || total > MAX_CACHE_BYTES) await cache.delete(entry.request);
  }
}

async function loadImage(url: string): Promise<Blob | null> {
  try {
    if (!('caches' in globalThis)) return null;
    const cache = await caches.open(CACHE_NAME);
    const previous = await cache.match(url);
    if (previous && isFreshPublicImage(Number(previous.headers.get(SAVED_AT)), Date.now())) {
      return await previous.blob();
    }
    if (previous) await cache.delete(url);
    if (Date.now() < retryFetchAfter) return null;
    let response: Response;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      response = await fetch(url, { signal: controller.signal });
      retryFetchAfter = 0;
    } catch (error) {
      appLog("warn", "image", "preview-fetch-network-failed");
      // Cross-origin redirects can be blocked by CORS. Avoid repeating the
      // failed fetch before falling back to the browser's native image load.
      if (error instanceof TypeError) retryFetchAfter = Date.now() + 60_000;
      return null;
    } finally {
      clearTimeout(timeout);
    }
    const contentType = response.headers.get("content-type")?.split(";")[0].trim() ?? "";
    const length = Number(response.headers.get("content-length"));
    if (!response.ok) {
      appLog("warn", "image", "preview-http-failed", response.status);
      return null;
    }
    if (!contentType.startsWith("image/") || length > MAX_IMAGE_BYTES) {
      appLog("warn", "image", "preview-response-unexpected");
      return null;
    }
    const blob = await response.blob();
    if (blob.size === 0 || blob.size > MAX_IMAGE_BYTES) return null;
    // Rebuild the response so the redirected URL is never retained in Cache Storage.
    writes = writes.catch(() => undefined).then(async () => {
      await cache.put(url, new Response(blob, { headers: {
        "Content-Type": contentType, [SAVED_AT]: String(Date.now()), [SIZE]: String(blob.size),
      } }));
      await trimCache(cache);
    }).catch(() => undefined);
    await writes;
    return blob;
  } catch {
    // Browsers with unavailable storage or blocked cross-origin redirects use the native image URL.
    return null;
  }
}

export function getPublicImageBlob(url: string): Promise<Blob | null> {
  if (typeof window === "undefined" || !isCacheablePublicImage(url, window.location.origin)) return Promise.resolve(null);
  const normalized = new URL(url, window.location.origin).href;
  const existing = pending.get(normalized);
  if (existing) return existing;
  const request = loadImage(normalized).finally(() => pending.delete(normalized));
  pending.set(normalized, request);
  return request;
}
