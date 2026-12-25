import type { SavedSite } from "../types/site";
import { normalizeSiteContent } from "../utils/siteContent";

export const PUBLIC_SITE_FRESH_MS = 5 * 60_000;
const MAX_STALE_MS = 24 * 60 * 60_000;
const PROJECT = import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true"
  ? "emulator"
  : (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "unconfigured");
const STORAGE_KEY = `portfolio-suresh:public-site:v1:${PROJECT}`;
const CHANGE_EVENT = "portfolio-suresh:public-site-changed";

export interface PublicSiteEntry {
  checkedAt: number;
  saved: SavedSite | null;
}

// Storage can be unavailable in private browsing or when its quota is exhausted.
let memoryEntry: PublicSiteEntry | null = null;
let storageUnavailable = false;

function parseEntry(raw: string | null, now: number): PublicSiteEntry | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const record = value as Record<string, unknown>;
    const checkedAt = record.checkedAt;
    if (typeof checkedAt !== "number" || !Number.isFinite(checkedAt) || checkedAt > now + 60_000 || now - checkedAt > MAX_STALE_MS) return null;
    if (record.saved === null) return { checkedAt, saved: null };
    if (typeof record.saved !== "object" || record.saved === null) return null;
    const saved = record.saved as Record<string, unknown>;
    if (typeof saved.site !== "object" || saved.site === null || typeof (saved.site as Record<string, unknown>).name !== "string") return null;
    const site = normalizeSiteContent(saved.site);
    if (site === null) return null;
    const date = typeof saved.updatedAt === "string" ? new Date(saved.updatedAt) : null;
    const updatedAt = date !== null && Number.isFinite(date.getTime()) ? date : null;
    return { checkedAt, saved: { site, updatedAt } };
  } catch {
    return null;
  }
}

export function readPublicSiteCache(now = Date.now()): PublicSiteEntry | null {
  if (typeof window === "undefined") return null;
  if (!storageUnavailable) {
    try {
      return parseEntry(window.localStorage.getItem(STORAGE_KEY), now);
    } catch {
      storageUnavailable = true;
    }
  }
  return memoryEntry !== null && now - memoryEntry.checkedAt <= MAX_STALE_MS ? memoryEntry : null;
}

/** A read started before an admin save must not overwrite the newer save. */
export function writePublicSiteCache(saved: SavedSite | null, readStartedAt?: number): PublicSiteEntry {
  const existing = readPublicSiteCache();
  if (readStartedAt !== undefined && existing !== null && existing.checkedAt > readStartedAt) return existing;
  const entry = { checkedAt: Date.now(), saved };
  memoryEntry = entry;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
      storageUnavailable = false;
    } catch {
      storageUnavailable = true;
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return entry;
}

export function subscribePublicSiteCache(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
