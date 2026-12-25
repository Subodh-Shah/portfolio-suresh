import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";

import { getFirebaseRuntime } from "../config/firebase";
import type { SavedSite, SiteContent } from "../types/site";
import { createAppError, createFieldValidationError, toAppError } from "../utils/firebaseErrors";
import {
  normalizeSiteContent,
  serializeSiteContent,
} from "../utils/siteContent";
import { validateSiteContent } from "../utils/siteValidation";
import { cached, invalidateCache } from "./contentCache";

/**
 * Site content lives in one Firestore document: site/public.
 * Security Rules allow anyone to read it and only verified admins
 * (admins/{uid} with role == "admin") to create or update it.
 */

const SITE_COLLECTION = "site";
const SITE_DOCUMENT = "public";
const CACHE_KEY = "site:public";

function readTimestamp(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

/**
 * Loads the saved site content, or null when no document exists yet.
 * Results are cached briefly in memory; failed reads are never cached.
 */
export async function getSiteContent(): Promise<SavedSite | null> {
  return cached(CACHE_KEY, async () => {
    const { db } = getFirebaseRuntime();
    try {
      const snapshot = await getDoc(doc(db, SITE_COLLECTION, SITE_DOCUMENT));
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
  });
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

  try {
    await setDoc(doc(db, SITE_COLLECTION, SITE_DOCUMENT), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw toAppError(error);
  }

  invalidateCache("site");
  return { site: normalized, updatedAt: new Date() };
}
