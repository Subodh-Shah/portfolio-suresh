import type { ExperienceEntry, HeroImage, MediaFile, SiteContent, SocialLink } from "../types/site";

/** Schema version stored on site/public; bump when the document shape changes. */
export const SITE_SCHEMA_VERSION = 2;
export const MAX_SOCIAL_LINKS = 8;
export const MAX_EXPERIENCE_ENTRIES = 20;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";
}

function optionalText(value: unknown): string | undefined {
  const result = text(value);
  return result === "" ? undefined : result;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const unique: string[] = [];
  for (const item of value) {
    const cleaned = text(item);
    if (cleaned !== "" && !unique.includes(cleaned)) unique.push(cleaned);
  }
  return unique;
}

function uniqueId(raw: unknown, index: number, used: Set<string>): string {
  const requested = text(raw) === "" ? `experience-${index + 1}` : text(raw);
  let candidate = requested;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${requested}-${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

function normalizeSocials(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return [];
  const socials: SocialLink[] = [];
  for (const item of value) {
    if (socials.length >= MAX_SOCIAL_LINKS) break;
    const record = asRecord(item);
    if (record === null) continue;
    const label = text(record.label);
    const href = text(record.href);
    if (label === "" || href === "") continue;
    socials.push({ label, href });
  }
  return socials;
}

function normalizeImages(value: unknown): HeroImage[] {
  if (!Array.isArray(value)) return [];
  const images: HeroImage[] = [];
  for (const item of value) {
    const record = asRecord(item);
    if (record === null) continue;
    const key = text(record.key);
    if (key === "") continue;
    images.push({ key, alt: text(record.alt) });
  }
  return images;
}

function normalizeFiles(record: UnknownRecord): MediaFile[] {
  const files: MediaFile[] = [];
  const seen = new Set<string>();
  const add = (file: MediaFile) => {
    if (!file.originalKey || seen.has(file.originalKey)) return;
    seen.add(file.originalKey);
    files.push(file);
  };
  if (Array.isArray(record.files)) {
    for (const value of record.files) {
      const item = asRecord(value);
      if (!item || (item.type !== "work-photo" && item.type !== "passport-photo" && item.type !== "document")) continue;
      const file: MediaFile = { type: item.type, originalKey: text(item.originalKey) };
      for (const key of ["title", "alt", "displayKey", "thumbnailKey", "contentType"] as const) {
        const value = optionalText(item[key]);
        if (value !== undefined) file[key] = value;
      }
      add(file);
    }
  } else {
    for (const image of normalizeImages(record.images)) {
      add({ type: "work-photo", originalKey: image.key, alt: image.alt });
    }
    const passport = optionalText(record.passportPhotoKey);
    if (passport !== undefined) add({ type: "passport-photo", originalKey: passport, alt: "Passport-size photo" });
  }
  return files;
}

function normalizeExperience(value: unknown): ExperienceEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: ExperienceEntry[] = [];
  const usedIds = new Set<string>();
  for (const [index, item] of value.entries()) {
    if (entries.length >= MAX_EXPERIENCE_ENTRIES) break;
    const record = asRecord(item);
    if (record === null) continue;

    const role = text(record.role);
    const organization = text(record.organization);
    if (role === "" || organization === "") continue;

    const entry: ExperienceEntry = {
      id: uniqueId(record.id, index, usedIds),
      role,
      organization,
      start: text(record.start),
      end: text(record.end),
    };

    const organizationUrl = optionalText(record.organizationUrl);
    if (organizationUrl !== undefined) entry.organizationUrl = organizationUrl;
    const location = optionalText(record.location);
    if (location !== undefined) entry.location = location;
    const summary = optionalText(record.summary);
    if (summary !== undefined) entry.summary = summary;
    const highlights = stringList(record.highlights);
    if (highlights.length > 0) entry.highlights = highlights;
    const tags = stringList(record.tags);
    if (tags.length > 0) entry.tags = tags;

    entries.push(entry);
  }
  return entries;
}

/**
 * Converts any raw value (Firestore document data, form output)
 * into a clean SiteContent. Returns null when the value is not an object.
 *
 * Malformed items are tolerated and dropped rather than rendered broken:
 * entries need their key text fields, blank optional values become absent,
 * and lists are capped at the UI limits.
 */
export function normalizeSiteContent(raw: unknown): SiteContent | null {
  const record = asRecord(raw);
  if (record === null) return null;

  const files = normalizeFiles(record);
  const site: SiteContent = {
    name: text(record.name),
    role: text(record.role),
    location: text(record.location),
    intro: text(record.intro),
    socials: normalizeSocials(record.socials),
    files,
    images: files.filter((file) => file.type === "work-photo").map((file) => ({ key: file.originalKey, alt: file.alt ?? "" })),
    experience: normalizeExperience(record.experience),
  };

  const email = optionalText(record.email);
  if (email !== undefined) site.email = email;
  const profilePhotoKey = optionalText(record.profilePhotoKey);
  if (profilePhotoKey !== undefined) site.profilePhotoKey = profilePhotoKey;
  for (const key of ["profilePhotoDisplayKey", "profilePhotoThumbnailKey"] as const) {
    const value = optionalText(record[key]);
    if (value !== undefined) site[key] = value;
  }
  const passportPhotoKey = files.find((file) => file.type === "passport-photo")?.originalKey;
  if (passportPhotoKey !== undefined) site.passportPhotoKey = passportPhotoKey;
  const resumeKey = optionalText(record.resumeKey);
  if (resumeKey !== undefined) site.resumeKey = resumeKey;
  const footerNote = optionalText(record.footerNote);
  if (footerNote !== undefined) site.footerNote = footerNote;

  return site;
}

/**
 * Builds the exact plain-object payload stored at site/public.
 * Optional/blank fields are omitted (no `undefined` values — Firestore rejects
 * them), and blank link/image rows that the normalizer drops disappear.
 */
export function serializeSiteContent(site: SiteContent): Record<string, unknown> {
  const normalized = normalizeSiteContent(site);
  if (normalized === null) {
    throw new Error("Site content must be an object.");
  }

  const payload: Record<string, unknown> = {
    schemaVersion: SITE_SCHEMA_VERSION,
    name: normalized.name,
    role: normalized.role,
    location: normalized.location,
    intro: normalized.intro,
    socials: normalized.socials.map(({ label, href }) => ({ label, href })),
    files: normalized.files.map((file) => ({ ...file })),
    experience: normalized.experience.map((entry) => {
      const item: Record<string, unknown> = {
        id: entry.id,
        role: entry.role,
        organization: entry.organization,
        start: entry.start,
        end: entry.end,
      };
      if (entry.organizationUrl !== undefined) {
        item.organizationUrl = entry.organizationUrl;
      }
      if (entry.location !== undefined) item.location = entry.location;
      if (entry.summary !== undefined) item.summary = entry.summary;
      if (entry.highlights !== undefined) item.highlights = entry.highlights;
      if (entry.tags !== undefined) item.tags = entry.tags;
      return item;
    }),
  };

  if (normalized.email !== undefined) payload.email = normalized.email;
  if (normalized.profilePhotoKey !== undefined) {
    payload.profilePhotoKey = normalized.profilePhotoKey;
  }
  for (const key of ["profilePhotoDisplayKey", "profilePhotoThumbnailKey"] as const) {
    if (normalized[key] !== undefined) payload[key] = normalized[key];
  }
  if (normalized.resumeKey !== undefined) payload.resumeKey = normalized.resumeKey;
  if (normalized.footerNote !== undefined) payload.footerNote = normalized.footerNote;

  return payload;
}
