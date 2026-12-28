import {
  doc,
  getDoc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";

import { getFirebaseRuntime } from "../config/firebase";
import { getFirebaseAuth } from "../config/firebaseAuth";
import type { SavedSite, SiteContent } from "../types/site";
import { createAppError, createFieldValidationError, toAppError } from "../utils/firebaseErrors";
import {
  normalizeSiteContent,
  serializeSiteContent,
} from "../utils/siteContent";
import { validateSiteContent } from "../utils/siteValidation";
import { cached, invalidateCache } from "./contentCache";
import { writePublicSiteCache } from "./publicSiteCache";

/**
 * Site content lives in one Firestore document: site/public.
 * Security Rules allow anyone to read it and only verified admins
 * (admins/{uid} with role == "admin") to create or update it.
 */

const SITE_COLLECTION = "site";
const SITE_DOCUMENT = "public";
const CACHE_KEY = "site:public";

function collectManagedMediaKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (typeof value === "string" && /^(?:public\/portfolio\/|images\/|profile\/|passport\/|resume\/)/.test(value)) keys.add(value);
  else if (Array.isArray(value)) value.forEach((item) => collectManagedMediaKeys(item, keys));
  else if (typeof value === "object" && value !== null) Object.values(value).forEach((item) => collectManagedMediaKeys(item, keys));
  return keys;
}

async function cleanupReplacedMedia(previous: SiteContent | null, next: SiteContent): Promise<void> {
  if (!previous) return;
  const retained = collectManagedMediaKeys(next);
  const removed = [...collectManagedMediaKeys(previous)].filter((key) => !retained.has(key));
  try {
    const user = getFirebaseAuth().currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    for (let offset = 0; offset < Math.max(removed.length, 1); offset += 100) {
      await fetch("/api/media/cleanup", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ keys: removed.slice(offset, offset + 100), ...(offset === 0 ? { sweep: true } : {}) }),
      });
    }
  } catch {
    // Publishing remains successful when storage cleanup is temporarily unavailable.
  }
}

function readTimestamp(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

async function readSiteContent(serverOnly: boolean): Promise<SavedSite | null> {
  const { db } = getFirebaseRuntime();
  try {
    const reference = doc(db, SITE_COLLECTION, SITE_DOCUMENT);
    const snapshot = await (serverOnly ? getDocFromServer(reference) : getDoc(reference));
    if (!snapshot.exists()) return null;

    const data: unknown = snapshot.data();
    const site = normalizeSiteContent(data);
    if (site === null) return null;

    const updatedAt =
      typeof data === "object" && data !== null && "updatedAt" in data
        ? readTimestamp((data as { updatedAt?: unknown }).updatedAt)
        : null;
    return { site, updatedAt };
  } catch (error) {
    throw toAppError(error);
  }
}

/** Loads the saved site content, sharing a short-lived in-memory read. */
export async function getSiteContent(): Promise<SavedSite | null> {
  return cached(CACHE_KEY, () => readSiteContent(false));
}

let refreshing: Promise<SavedSite | null> | null = null;

/** Share a fresh read across simultaneous public refreshes. */
export function refreshSiteContent(): Promise<SavedSite | null> {
  if (refreshing !== null) return refreshing;
  invalidateCache(CACHE_KEY);
  // Only a server response should advance the public cache's freshness time.
  const request = cached(CACHE_KEY, () => readSiteContent(true));
  refreshing = request;
  void request.finally(() => {
    if (refreshing === request) refreshing = null;
  }).catch(() => {});
  return request;
}

/**
 * Validates and writes the full site/public document. Using setDoc (no merge)
 * removes cleared optional fields and deleted rows atomically. updatedAt is a
 * server timestamp; Security Rules require it to equal request.time.
 */
export async function saveSiteContent(site: SiteContent): Promise<SavedSite> {
  const fieldErrors = validateSiteContent(site);
  if (Object.keys(fieldErrors).length > 0) {
    throw createFieldValidationError(fieldErrors);
  }

  const { db } = getFirebaseRuntime();
  const payload = serializeSiteContent(site);
  const normalized = normalizeSiteContent(payload);
  if (normalized === null) {
    throw createAppError("invalid-input", "Site content is invalid.");
  }

  const previous = await readSiteContent(true).then((saved) => saved?.site ?? null).catch(() => null);
  try {
    await setDoc(doc(db, SITE_COLLECTION, SITE_DOCUMENT), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw toAppError(error);
  }

  await cleanupReplacedMedia(previous, normalized);

  invalidateCache("site");
  const saved = { site: normalized, updatedAt: new Date() };
  writePublicSiteCache(saved);
  return saved;
}
