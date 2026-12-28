import { afterEach, describe, expect, it, vi } from "vitest";

const origin = "https://portfolio.example";
const preview = `${origin}/api/media/download?key=public%2Fphoto.jpg`;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

describe("public image cache", () => {
  it("only accepts same-origin preview URLs, never downloads", async () => {
    const { isCacheablePublicImage } = await import("../publicImageCache");
    expect(isCacheablePublicImage(preview, origin)).toBe(true);
    expect(isCacheablePublicImage("/api/media/download?key=x", origin)).toBe(true);
    expect(isCacheablePublicImage("/api/media/download?key=x&download=1", origin)).toBe(false);
    expect(isCacheablePublicImage("https://other.example/api/media/download?key=x", origin)).toBe(false);
    expect(isCacheablePublicImage("/images/photo.jpg", origin)).toBe(false);
  });

  it("expires after five minutes", async () => {
    const { isFreshPublicImage, PUBLIC_IMAGE_CACHE_TTL_MS } = await import("../publicImageCache");
    expect(isFreshPublicImage(100, 101)).toBe(true);
    expect(isFreshPublicImage(100, 100 + PUBLIC_IMAGE_CACHE_TTL_MS)).toBe(false);
    expect(isFreshPublicImage(100, 99)).toBe(false);
  });

  it("deduplicates concurrent loads and reuses the stored image", async () => {
    const stored = new Map<string, Response>();
    const cache = {
      match: (key: string) => Promise.resolve(stored.get(key)?.clone()),
      put: (key: string, value: Response) => { stored.set(key, value); return Promise.resolve(); },
      delete: (key: string) => Promise.resolve(stored.delete(key)),
      keys: () => Promise.resolve([...stored.keys()].map((key) => new Request(key))),
    };
    const fetchImage = vi.fn(() => Promise.resolve(new Response("image bytes", { headers: { "Content-Type": "image/jpeg" } })));
    vi.stubGlobal("window", { location: { origin } });
    vi.stubGlobal("caches", { open: () => Promise.resolve(cache) });
    vi.stubGlobal("fetch", fetchImage);
    const { getPublicImageBlob } = await import("../publicImageCache");
    const [a, b] = await Promise.all([getPublicImageBlob(preview), getPublicImageBlob(preview)]);
    expect(a?.size).toBeGreaterThan(0);
    expect(b).toBe(a);
    expect(await getPublicImageBlob(preview)).not.toBeNull();
    expect(fetchImage).toHaveBeenCalledTimes(1);
  });

  it("backs off after a blocked fetch and returns the native fallback", async () => {
    const fetchImage = vi.fn(() => Promise.reject(new TypeError("blocked")));
    vi.stubGlobal("window", { location: { origin } });
    vi.stubGlobal("caches", { open: () => Promise.resolve({ match: () => Promise.resolve(undefined) }) });
    vi.stubGlobal("fetch", fetchImage);
    const { getPublicImageBlob } = await import("../publicImageCache");
    expect(await getPublicImageBlob(preview)).toBeNull();
    expect(await getPublicImageBlob(`${preview}2`)).toBeNull();
    expect(fetchImage).toHaveBeenCalledTimes(1);
  });
  it("falls back when a preview fetch stalls", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { location: { origin } });
    vi.stubGlobal("caches", { open: () => Promise.resolve({ match: () => Promise.resolve(undefined) }) });
    const fetchImage = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
      options.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }));
    vi.stubGlobal("fetch", fetchImage);
    const { getPublicImageBlob } = await import("../publicImageCache");
    const loading = getPublicImageBlob(preview);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(await loading).toBeNull();
    expect(fetchImage).toHaveBeenCalledTimes(1);
  });

});
