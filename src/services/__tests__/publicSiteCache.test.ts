import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emptySite } from "../../content/emptySite";
import type { SavedSite } from "../../types/site";
import { readPublicSiteCache, subscribePublicSiteCache, writePublicSiteCache } from "../publicSiteCache";

const saved = (name: string): SavedSite => ({
  site: { ...emptySite, name },
  updatedAt: new Date("2026-01-01T00:00:00Z"),
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  const storage = new Map<string, string>();
  const events = new EventTarget();
  vi.stubGlobal("window", Object.assign(events, {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
    },
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("public site cache", () => {
  it("restores a normalized snapshot and its timestamp", () => {
    writePublicSiteCache(saved("Suresh"));
    expect(readPublicSiteCache()?.saved).toEqual(saved("Suresh"));
  });

  it("discards snapshots after the stale fallback window", () => {
    writePublicSiteCache(saved("Suresh"));
    vi.advanceTimersByTime(24 * 60 * 60_000 + 1);
    expect(readPublicSiteCache()).toBeNull();
  });

  it("keeps a newer save when an older read finishes", () => {
    const startedAt = Date.now();
    vi.advanceTimersByTime(1);
    writePublicSiteCache(saved("New name"));
    const result = writePublicSiteCache(saved("Old name"), startedAt);
    expect(result.saved?.site.name).toBe("New name");
    expect(readPublicSiteCache()?.saved?.site.name).toBe("New name");
  });

  it("notifies subscribers on saves and removes listeners", () => {
    const listener = vi.fn();
    const unsubscribe = subscribePublicSiteCache(listener);
    writePublicSiteCache(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(readPublicSiteCache()?.saved).toBeNull();
    unsubscribe();
    writePublicSiteCache(saved("Suresh"));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
