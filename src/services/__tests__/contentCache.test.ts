import { beforeEach, describe, expect, it, vi } from "vitest";

import { cached, clearCache, invalidateCache } from "../contentCache";

beforeEach(() => {
  clearCache();
  vi.useRealTimers();
});

describe("cached", () => {
  it("returns the loader value", async () => {
    await expect(cached("k:value", () => Promise.resolve(42))).resolves.toBe(42);
  });

  it("shares one in-flight load between concurrent callers", async () => {
    let loads = 0;
    const loader = (): Promise<string> => {
      loads += 1;
      return Promise.resolve("shared");
    };
    const [a, b] = await Promise.all([
      cached("k:share", loader),
      cached("k:share", loader),
    ]);
    expect(a).toBe("shared");
    expect(b).toBe("shared");
    expect(loads).toBe(1);
  });

  it("reuses the cached value until invalidated", async () => {
    let loads = 0;
    const loader = (): Promise<number> => {
      loads += 1;
      return Promise.resolve(loads);
    };
    await expect(cached("k:reuse", loader)).resolves.toBe(1);
    await expect(cached("k:reuse", loader)).resolves.toBe(1);
    expect(loads).toBe(1);

    invalidateCache("k");
    await expect(cached("k:reuse", loader)).resolves.toBe(2);
  });

  it("never caches failures, so retries re-run the loader", async () => {
    let loads = 0;
    const loader = (): Promise<string> => {
      loads += 1;
      return Promise.reject(new Error("boom"));
    };
    await expect(cached("k:fail", loader)).rejects.toThrow("boom");
    await expect(cached("k:fail", loader)).rejects.toThrow("boom");
    expect(loads).toBe(2);
  });

  it("expires entries after the TTL", async () => {
    vi.useFakeTimers();
    try {
      let loads = 0;
      const loader = (): Promise<number> => {
        loads += 1;
        return Promise.resolve(loads);
      };
      await expect(cached("k:ttl", loader, 60_000)).resolves.toBe(1);
      vi.advanceTimersByTime(61_000);
      await expect(cached("k:ttl", loader, 60_000)).resolves.toBe(2);
      expect(loads).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("invalidateCache drops keys with the prefix and prefix separators", async () => {
    const loader = (tag: string): Promise<string> => Promise.resolve(tag);
    await cached("site:public", () => loader("a"));
    await cached("site/other", () => loader("b"));
    await cached("sitex:keep", () => loader("c"));

    invalidateCache("site");

    let loads = 0;
    await cached("site:public", () => {
      loads += 1;
      return loader("a2");
    });
    await cached("site/other", () => {
      loads += 1;
      return loader("b2");
    });
    await cached("sitex:keep", () => {
      loads += 1;
      return loader("c2");
    });
    expect(loads).toBe(2);
  });
});
