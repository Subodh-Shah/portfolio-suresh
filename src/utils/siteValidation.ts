import type { ExperienceEntry, HeroImage, MediaFile, SiteContent, SocialLink } from "../types/site";
import {
  MAX_EXPERIENCE_ENTRIES,
  MAX_SOCIAL_LINKS,
} from "./siteContent";

// Keep the validation module's public limits available to callers and tests.
// The values themselves are defined alongside content normalization.
export {
  MAX_EXPERIENCE_ENTRIES,
  MAX_SOCIAL_LINKS,
} from "./siteContent";

export type FieldErrors = Record<string, string>;

export const LIMITS = {
  name: 80,
  role: 100,
  location: 80,
  intro: 1200,
  email: 254,
  mediaKey: 500,
  footerNote: 160,
  socialLabel: 40,
  url: 2048,
  imageAlt: 200,
  experienceRole: 100,
  organization: 120,
  experienceLocation: 80,
  period: 40,
  summary: 1500,
  highlight: 300,
  tag: 40,
  highlightsPerRole: 12,
  tagsPerRole: 20,
} as const;

export const MIN_LIMITS = {
  name: 2,
  role: 2,
  location: 2,
  intro: 20,
  email: 6,
  mediaKey: 3,
  footerNote: 3,
  socialLabel: 1,
  url: 10,
  imageAlt: 5,
  experienceRole: 2,
  organization: 2,
  experienceLocation: 2,
  period: 2,
  summary: 10,
  highlight: 10,
  tag: 1,
} as const;

export const MIN_LOGIN_PASSWORD_LENGTH = 6;
export const MAX_LOGIN_PASSWORD_LENGTH = 128;

export interface BioFormValues {
  name: string;
  role: string;
  location: string;
  intro: string;
  email: string;
  profilePhotoKey: string;
  passportPhotoKey: string;
  resumeKey: string;
  footerNote: string;
}

export interface ExperienceFormValues {
  role: string;
  organization: string;
  organizationUrl: string;
  location: string;
  start: string;
  end: string;
  summary: string;
  /** One highlight per line. */
  highlights: string;
  /** Comma- or newline-separated tags. */
  tags: string;
}

export function isBlank(value: string | null | undefined): boolean {
  return value === null || value === undefined || value.trim() === "";
}

/** Normalizes form text before it is validated, compared, or persisted. */
export function normalizeFormText(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

export function requiredError(label: string, value: string): string | null {
  return isBlank(value) ? `${label} is required.` : null;
}

export function maxLengthError(
  label: string,
  value: string,
  max: number,
): string | null {
  return value.trim().length > max
    ? `${label} must be ${max} characters or fewer.`
    : null;
}

export function minLengthError(
  label: string,
  value: string,
  min: number,
): string | null {
  const length = value.trim().length;
  return length > 0 && length < min
    ? `${label} must be at least ${min} characters.`
    : null;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function emailError(label: string, value: string): string | null {
  const required = requiredError(label, value);
  if (required !== null) return required;
  const minimum = minLengthError(label, value, MIN_LIMITS.email);
  if (minimum !== null) return minimum;
  return isValidEmail(value) ? null : `${label} must be a valid email address.`;
}

export function optionalEmailError(label: string, value: string): string | null {
  if (isBlank(value)) return null;
  const minimum = minLengthError(label, value, MIN_LIMITS.email);
  if (minimum !== null) return minimum;
  return isValidEmail(value) ? null : `${label} must be a valid email address.`;
}

/** Validates Firebase email/password sign-in fields without rewriting the password. */
export function validateLoginForm(email: string, password: string): FieldErrors {
  const normalizedEmail = email.trim();
  return compactErrors({
    email: normalizedEmail.length > LIMITS.email
      ? `Email must be ${LIMITS.email} characters or fewer.`
      : emailError("Email", normalizedEmail),
    password: password.length === 0
      ? "Password is required."
      : password.length < MIN_LOGIN_PASSWORD_LENGTH
        ? `Password must be at least ${MIN_LOGIN_PASSWORD_LENGTH} characters.`
        : password.length > MAX_LOGIN_PASSWORD_LENGTH
          ? `Password must be ${MAX_LOGIN_PASSWORD_LENGTH} characters or fewer.`
          : null,
  });
}

export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "" || /\s/.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname !== "" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

/** Canonical URL for saves and duplicate checks; invalid values are only trimmed. */
export function normalizeHttpUrl(value: string): string {
  const trimmed = normalizeFormText(value);
  if (!isHttpUrl(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    url.hostname = url.hostname.toLowerCase();
    return url.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Accepts the media references mediaUrl() can resolve safely:
 * public http(s) URLs (including protocol-relative), root-relative local
 * paths, image data URLs, or B2 object keys (no dangerous URI scheme).
 */
export function isMediaReference(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > LIMITS.mediaKey) return false;
  for (let index = 0; index < trimmed.length; index += 1) {
    const code = trimmed.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return false;
  }
  if (/^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml);/i.test(trimmed)) {
    return true;
  }
  if (/^(?:https?:)?\/\//i.test(trimmed)) {
    if (trimmed.startsWith("//")) return true;
    return isHttpUrl(trimmed);
  }
  if (trimmed.startsWith("/")) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return false;
  return true;
}

export function parseLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** Splits tags on commas or newlines, trimming and dropping duplicates. */
export function parseTags(value: string): string[] {
  const unique: string[] = [];
  for (const part of value.split(/[,\r\n]+/)) {
    const tag = part.trim();
    if (tag !== "" && !unique.includes(tag)) unique.push(tag);
  }
  return unique;
}

export function compactErrors(
  entries: Record<string, string | null | undefined>,
): FieldErrors {
  const errors: FieldErrors = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== null && value !== undefined && value !== "") {
      errors[key] = value;
    }
  }
  return errors;
}

export function bioFormFromSite(site: SiteContent): BioFormValues {
  return normalizeBioForm({
    name: site.name,
    role: site.role,
    location: site.location,
    intro: site.intro,
    email: site.email ?? "",
    profilePhotoKey: site.profilePhotoKey ?? "",
    passportPhotoKey: site.passportPhotoKey ?? "",
    resumeKey: site.resumeKey ?? "",
    footerNote: site.footerNote ?? "",
  });
}

export function normalizeBioForm(values: BioFormValues): BioFormValues {
  return {
    name: normalizeFormText(values.name),
    role: normalizeFormText(values.role),
    location: normalizeFormText(values.location),
    intro: normalizeFormText(values.intro),
    email: normalizeFormText(values.email),
    profilePhotoKey: normalizeFormText(values.profilePhotoKey),
    passportPhotoKey: normalizeFormText(values.passportPhotoKey),
    resumeKey: normalizeFormText(values.resumeKey),
    footerNote: normalizeFormText(values.footerNote),
  };
}

export function applyBioForm(site: SiteContent, values: BioFormValues): SiteContent {
  const normalized = normalizeBioForm(values);
  const next: SiteContent = {
    ...site,
    name: normalized.name,
    role: normalized.role,
    location: normalized.location,
    intro: normalized.intro,
  };
  const email = normalized.email;
  const profilePhotoKey = normalized.profilePhotoKey;
  const passportPhotoKey = normalized.passportPhotoKey;
  const resumeKey = normalized.resumeKey;
  const footerNote = normalized.footerNote;
  if (email !== "") next.email = email;
  else delete next.email;
  if (profilePhotoKey !== "") next.profilePhotoKey = profilePhotoKey;
  else delete next.profilePhotoKey;
  if (passportPhotoKey !== "") next.passportPhotoKey = passportPhotoKey;
  else delete next.passportPhotoKey;
  if (resumeKey !== "") next.resumeKey = resumeKey;
  else delete next.resumeKey;
  if (footerNote !== "") next.footerNote = footerNote;
  else delete next.footerNote;
  return next;
}

export function validateBioForm(values: BioFormValues): FieldErrors {
  const normalized = normalizeBioForm(values);
  const resumeKey = normalized.resumeKey;
  return compactErrors({
    name:
      requiredError("Name", normalized.name) ??
      minLengthError("Name", normalized.name, MIN_LIMITS.name) ??
      maxLengthError("Name", normalized.name, LIMITS.name),
    role:
      requiredError("Role", normalized.role) ??
      minLengthError("Role", normalized.role, MIN_LIMITS.role) ??
      maxLengthError("Role", normalized.role, LIMITS.role),
    location:
      minLengthError("Location", normalized.location, MIN_LIMITS.location) ??
      maxLengthError("Location", normalized.location, LIMITS.location),
    intro:
      requiredError("Intro", normalized.intro) ??
      minLengthError("Intro", normalized.intro, MIN_LIMITS.intro) ??
      maxLengthError("Intro", normalized.intro, LIMITS.intro),
    email:
      maxLengthError("Email", normalized.email, LIMITS.email) ??
      optionalEmailError("Email", normalized.email),
    profilePhotoKey:
      minLengthError("Profile photo", normalized.profilePhotoKey, MIN_LIMITS.mediaKey) ??
      maxLengthError("Profile photo", normalized.profilePhotoKey, LIMITS.mediaKey) ??
      (normalized.profilePhotoKey !== "" &&
      !isMediaReference(normalized.profilePhotoKey)
        ? "Profile photo must be a B2 object key, a root-relative path, or an https URL."
        : null),
    passportPhotoKey:
      minLengthError("Passport-size photo", normalized.passportPhotoKey, MIN_LIMITS.mediaKey) ??
      maxLengthError("Passport-size photo", normalized.passportPhotoKey, LIMITS.mediaKey) ??
      (normalized.passportPhotoKey !== "" &&
      !isMediaReference(normalized.passportPhotoKey)
        ? "Passport-size photo must be a B2 object key, a root-relative path, or an https URL."
        : null),
    resumeKey:
      minLengthError("Resume key", resumeKey, MIN_LIMITS.mediaKey) ??
      maxLengthError("Resume key", resumeKey, LIMITS.mediaKey) ??
      (resumeKey !== "" && !isMediaReference(resumeKey)
        ? "Resume key must be a B2 object key, a root-relative path, or an https URL."
        : null),
    footerNote:
      minLengthError("Footer note", normalized.footerNote, MIN_LIMITS.footerNote) ??
      maxLengthError("Footer note", normalized.footerNote, LIMITS.footerNote),
  });
}

/** Normalizes each row without dropping blank rows, preserving field-error indices. */
export function normalizeSocialRows(socials: SocialLink[]): SocialLink[] {
  return socials.map((social) => ({
    label: normalizeFormText(social.label),
    href: normalizeHttpUrl(social.href),
  }));
}

/** Normalizes image keys and alt text without dropping rows or changing error indexes. */
export function normalizeImageRows(images: HeroImage[]): HeroImage[] {
  return images.map((image) => ({
    key: normalizeFormText(image.key),
    alt: normalizeFormText(image.alt),
  }));
}

/** Validates rows after removing fully blank "add new" rows. */
export function validateSocials(socials: SocialLink[]): FieldErrors {
  const entries: Record<string, string | null> = {};
  const normalized = normalizeSocialRows(socials);
  const populated = normalized.filter((social) => social.label !== "" || social.href !== "");
  if (populated.length > MAX_SOCIAL_LINKS) {
    entries.socials = `Add at most ${MAX_SOCIAL_LINKS} social links.`;
  }
  const seenUrls = new Set<string>();
  normalized.forEach((social, index) => {
    const label = social.label;
    const href = social.href;
    if (label === "" && href === "") return;
    entries[`social-${index}-label`] =
      requiredError("Label", label) ??
      minLengthError("Label", label, MIN_LIMITS.socialLabel) ??
      maxLengthError("Label", label, LIMITS.socialLabel);
    const minimumHrefError = minLengthError("URL", href, MIN_LIMITS.url);
    let hrefError = isBlank(href)
      ? "URL is required."
      : minimumHrefError ??
        (href.length > LIMITS.url
          ? `URL must be ${LIMITS.url} characters or fewer.`
          : !isHttpUrl(href)
            ? "Enter a full URL starting with http:// or https://."
            : null);
    if (hrefError === null) {
      const parsed = new URL(href);
      const canonical = `${parsed.origin.toLowerCase()}${parsed.pathname.replace(/\/+$/, "") || "/"}${parsed.search}${parsed.hash}`;
      if (seenUrls.has(canonical)) hrefError = "This URL is already used by another social link.";
      else seenUrls.add(canonical);
    }
    entries[`social-${index}-href`] = hrefError;
  });
  return compactErrors(entries);
}

/** Validates rows after removing fully blank "add new" rows. */
export function validateImages(images: HeroImage[]): FieldErrors {
  const entries: Record<string, string | null> = {};
  normalizeImageRows(images).forEach((image, index) => {
    const key = image.key;
    const alt = image.alt;
    if (key === "" && alt === "") return;
    if (key === "") {
      entries[`image-${index}-key`] = "Image key is required.";
    } else if (key.length < MIN_LIMITS.mediaKey) {
      entries[`image-${index}-key`] =
        `Image key must be at least ${MIN_LIMITS.mediaKey} characters.`;
    } else if (key.length > LIMITS.mediaKey) {
      entries[`image-${index}-key`] =
        `Image key must be ${LIMITS.mediaKey} characters or fewer.`;
    } else if (!isMediaReference(key)) {
      entries[`image-${index}-key`] =
        "Image key must be a B2 object key, a root-relative path, or an https URL.";
    }
    entries[`image-${index}-alt`] =
      requiredError("Alt text", alt) ??
      minLengthError("Alt text", alt, MIN_LIMITS.imageAlt) ??
      maxLengthError("Alt text", alt, LIMITS.imageAlt);
  });
  return compactErrors(entries);
}

/** Validate library metadata without imposing a file-count limit. */
export function validateMediaFiles(files: MediaFile[]): FieldErrors {
  const errors: FieldErrors = {};
  const seen = new Set<string>();
  files.forEach((file, index) => {
    const prefix = `file-${index}`;
    if (!["work-photo", "passport-photo", "document"].includes(file.type)) {
      errors[`${prefix}-type`] = "Choose a supported file type.";
    }
    for (const field of ["originalKey", "displayKey", "thumbnailKey"] as const) {
      const value = file[field]?.trim() ?? "";
      const error = field === "originalKey" && value === ""
        ? "Original file is required."
        : value !== "" && !isMediaReference(value)
          ? "Enter a valid media reference."
          : null;
      if (error) errors[`${prefix}-${field}`] = error;
    }
    const original = file.originalKey.trim();
    if (original && seen.has(original)) errors[`${prefix}-originalKey`] = "This file is already in the library.";
    seen.add(original);
    const contentType = file.contentType?.trim().toLowerCase();
    const allowedTypes = file.type === "document"
      ? ["application/pdf"]
      : ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (contentType && !allowedTypes.includes(contentType)) {
      errors[`${prefix}-contentType`] = "Content type does not match the selected file type.";
    }
    if (file.type === "document") {
      const title = file.title?.trim() ?? "";
      const error = requiredError("Document title", title) ?? maxLengthError("Document title", title, LIMITS.imageAlt);
      if (error) errors[`${prefix}-title`] = error;
    } else {
      const alt = file.alt?.trim() ?? "";
      const error = requiredError("Alt text", alt) ?? minLengthError("Alt text", alt, MIN_LIMITS.imageAlt) ?? maxLengthError("Alt text", alt, LIMITS.imageAlt);
      if (error) errors[`${prefix}-alt`] = error;
    }
  });
  return errors;
}

export function experienceFormFromEntry(entry: ExperienceEntry): ExperienceFormValues {
  return normalizeExperienceForm({
    role: entry.role,
    organization: entry.organization,
    organizationUrl: entry.organizationUrl ?? "",
    location: entry.location ?? "",
    start: entry.start,
    end: entry.end,
    summary: entry.summary ?? "",
    highlights: (entry.highlights ?? []).join("\n"),
    tags: (entry.tags ?? []).join(", "),
  });
}

export function normalizeExperienceForm(values: ExperienceFormValues): ExperienceFormValues {
  return {
    role: normalizeFormText(values.role),
    organization: normalizeFormText(values.organization),
    organizationUrl: normalizeHttpUrl(values.organizationUrl),
    location: normalizeFormText(values.location),
    start: normalizeFormText(values.start),
    end: normalizeFormText(values.end),
    summary: normalizeFormText(values.summary),
    highlights: normalizeFormText(values.highlights),
    tags: normalizeFormText(values.tags),
  };
}

export function buildExperienceEntry(
  values: ExperienceFormValues,
  id: string,
): ExperienceEntry {
  const normalized = normalizeExperienceForm(values);
  const entry: ExperienceEntry = {
    id,
    role: normalized.role,
    organization: normalized.organization,
    start: normalized.start,
    end: normalized.end,
  };
  const organizationUrl = normalized.organizationUrl;
  const location = normalized.location;
  const summary = normalized.summary;
  const highlights = parseLines(normalized.highlights);
  const tags = parseTags(normalized.tags);
  if (organizationUrl !== "") entry.organizationUrl = organizationUrl;
  if (location !== "") entry.location = location;
  if (summary !== "") entry.summary = summary;
  if (highlights.length > 0) entry.highlights = highlights;
  if (tags.length > 0) entry.tags = tags;
  return entry;
}

export function validateExperienceForm(values: ExperienceFormValues): FieldErrors {
  const normalized = normalizeExperienceForm(values);
  const highlights = parseLines(normalized.highlights);
  const tags = parseTags(normalized.tags);
  const organizationUrl = normalized.organizationUrl;

  let highlightsError: string | null = null;
  if (highlights.length > LIMITS.highlightsPerRole) {
    highlightsError = `Add at most ${LIMITS.highlightsPerRole} highlights.`;
  } else {
    const tooShort = highlights.find((line) => line.trim().length < MIN_LIMITS.highlight);
    const tooLong = highlights.find((line) => line.length > LIMITS.highlight);
    if (tooShort !== undefined) {
      highlightsError = `Each highlight must be at least ${MIN_LIMITS.highlight} characters.`;
    } else if (tooLong !== undefined) {
      highlightsError = `Each highlight must be ${LIMITS.highlight} characters or fewer.`;
    }
  }

  let tagsError: string | null = null;
  if (tags.length > LIMITS.tagsPerRole) {
    tagsError = `Add at most ${LIMITS.tagsPerRole} tags.`;
  } else {
    const tooShort = tags.find((tag) => tag.length < MIN_LIMITS.tag);
    const tooLong = tags.find((tag) => tag.length > LIMITS.tag);
    if (tooShort !== undefined) {
      tagsError = `Each tag must be at least ${MIN_LIMITS.tag} character.`;
    } else if (tooLong !== undefined) {
      tagsError = `Each tag must be ${LIMITS.tag} characters or fewer.`;
    }
  }

  const minimumOrganizationUrlError = minLengthError(
    "Organization URL",
    organizationUrl,
    MIN_LIMITS.url,
  );

  return compactErrors({
    role:
      requiredError("Role", normalized.role) ??
      minLengthError("Role", normalized.role, MIN_LIMITS.experienceRole) ??
      maxLengthError("Role", normalized.role, LIMITS.experienceRole),
    organization:
      requiredError("Organization", normalized.organization) ??
      minLengthError("Organization", normalized.organization, MIN_LIMITS.organization) ??
      maxLengthError("Organization", normalized.organization, LIMITS.organization),
    organizationUrl:
      organizationUrl.length > LIMITS.url
        ? `Organization URL must be ${LIMITS.url} characters or fewer.`
        : minimumOrganizationUrlError ??
          (organizationUrl !== "" && !isHttpUrl(organizationUrl)
            ? "Enter a full URL starting with http:// or https://."
            : null),
    location:
      minLengthError("Location", normalized.location, MIN_LIMITS.experienceLocation) ??
      maxLengthError("Location", normalized.location, LIMITS.experienceLocation),
    start:
      requiredError("Start", normalized.start) ??
      minLengthError("Start", normalized.start, MIN_LIMITS.period) ??
      maxLengthError("Start", normalized.start, LIMITS.period) ??
      invalidStructuredPeriodError(normalized.start),
    end:
      requiredError("End", normalized.end) ??
      minLengthError("End", normalized.end, MIN_LIMITS.period) ??
      maxLengthError("End", normalized.end, LIMITS.period) ??
      invalidStructuredPeriodError(normalized.end) ??
      experiencePeriodOrderError(normalized.start, normalized.end),
    summary:
      minLengthError("Summary", normalized.summary, MIN_LIMITS.summary) ??
      maxLengthError("Summary", normalized.summary, LIMITS.summary),
    highlights: highlightsError,
    tags: tagsError,
  });
}

interface StructuredPeriod {
  precision: "year" | "month" | "day";
  ordinal: number;
}

/** Compare only exact YYYY, YYYY-MM, or valid YYYY-MM-DD values. Free-form legacy periods remain accepted. */
function parseStructuredPeriod(value: string): StructuredPeriod | null {
  const yearOnly = /^(\d{4})$/.exec(value);
  if (yearOnly !== null) {
    const year = Number(yearOnly[1]);
    return year >= 1000 ? { precision: "year", ordinal: year } : null;
  }
  const yearMonth = /^(\d{4})-(\d{2})$/.exec(value);
  if (yearMonth !== null) {
    const year = Number(yearMonth[1]);
    const month = Number(yearMonth[2]);
    if (year >= 1000 && month >= 1 && month <= 12) {
      return { precision: "month", ordinal: year * 12 + month };
    }
    return null;
  }
  const fullDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (fullDate === null) return null;
  const year = Number(fullDate[1]);
  const month = Number(fullDate[2]);
  const day = Number(fullDate[3]);
  if (year < 1000) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return { precision: "day", ordinal: date.getTime() };
}

function invalidStructuredPeriodError(value: string): string | null {
  if (!/^\d{4}(?:-\d{2})(?:-\d{2})?$/.test(value) && !/^\d{4}$/.test(value)) {
    return null;
  }
  return parseStructuredPeriod(value) === null
    ? "Enter a valid year or date, or use a free-form period."
    : null;
}

function experiencePeriodOrderError(start: string, end: string): string | null {
  if (end.toLowerCase() === "present") return null;
  const first = parseStructuredPeriod(start);
  const last = parseStructuredPeriod(end);
  if (first === null || last === null || first.precision !== last.precision) return null;
  return last.ordinal < first.ordinal
    ? "End must be the same as or later than Start."
    : null;
}

/**
 * Full defense-in-depth validation used before writing / when testing.
 * Field keys are prefixed (`bio-name`, `image-0-key`, `entry-<id>-role`, …).
 */
export function validateSiteContent(site: SiteContent): FieldErrors {
  const entries: Record<string, string | null> = {};

  for (const [key, message] of Object.entries(
    validateBioForm(bioFormFromSite(site)),
  )) {
    entries[`bio-${key}`] = message;
  }
  for (const [key, message] of Object.entries(validateSocials(site.socials))) {
    entries[key] = message;
  }
  for (const [key, message] of Object.entries(validateMediaFiles(site.files))) {
    entries[key] = message;
  }
  if (site.experience.length > MAX_EXPERIENCE_ENTRIES) {
    entries.experience = `Add at most ${MAX_EXPERIENCE_ENTRIES} experience entries.`;
  }
  const seenIds = new Set<string>();
  site.experience.forEach((entry, index) => {
    if (entry.id.trim() === "") {
      entries[`entry-${index}-id`] = "Experience id is required.";
    } else if (seenIds.has(entry.id)) {
      entries[`entry-${index}-id`] = "Experience ids must be unique.";
    }
    seenIds.add(entry.id);
    for (const [key, message] of Object.entries(
      validateExperienceForm(experienceFormFromEntry(entry)),
    )) {
      entries[`entry-${index}-${key}`] = message;
    }
  });
  return compactErrors(entries);
}
