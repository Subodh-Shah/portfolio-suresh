import type { ExperienceEntry, HeroImage, SiteContent, SocialLink } from "../types/site";
import {
  MAX_EXPERIENCE_ENTRIES,
  MAX_HERO_IMAGES,
  MAX_SOCIAL_LINKS,
} from "./siteContent";

// Keep the validation module's public limits available to callers and tests.
// The values themselves are defined alongside content normalization.
export {
  MAX_EXPERIENCE_ENTRIES,
  MAX_HERO_IMAGES,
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

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function emailError(label: string, value: string): string | null {
  const required = requiredError(label, value);
  if (required !== null) return required;
  return isValidEmail(value) ? null : `${label} must be a valid email address.`;
}

export function optionalEmailError(label: string, value: string): string | null {
  if (isBlank(value)) return null;
  return isValidEmail(value) ? null : `${label} must be a valid email address.`;
}

export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "" || /\s/.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname !== "";
  } catch {
    return false;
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
  return {
    name: site.name,
    role: site.role,
    location: site.location,
    intro: site.intro,
    email: site.email ?? "",
    profilePhotoKey: site.profilePhotoKey ?? "",
    passportPhotoKey: site.passportPhotoKey ?? "",
    resumeKey: site.resumeKey ?? "",
    footerNote: site.footerNote ?? "",
  };
}

export function applyBioForm(site: SiteContent, values: BioFormValues): SiteContent {
  const next: SiteContent = {
    ...site,
    name: values.name.trim(),
    role: values.role.trim(),
    location: values.location.trim(),
    intro: values.intro.trim(),
  };
  const email = values.email.trim();
  const profilePhotoKey = values.profilePhotoKey.trim();
  const passportPhotoKey = values.passportPhotoKey.trim();
  const resumeKey = values.resumeKey.trim();
  const footerNote = values.footerNote.trim();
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
  const resumeKey = values.resumeKey.trim();
  return compactErrors({
    name:
      requiredError("Name", values.name) ??
      maxLengthError("Name", values.name, LIMITS.name),
    role:
      requiredError("Role", values.role) ??
      maxLengthError("Role", values.role, LIMITS.role),
    location: maxLengthError("Location", values.location, LIMITS.location),
    intro:
      requiredError("Intro", values.intro) ??
      maxLengthError("Intro", values.intro, LIMITS.intro),
    email:
      optionalEmailError("Email", values.email) ??
      maxLengthError("Email", values.email, LIMITS.email),
    profilePhotoKey:
      maxLengthError("Profile photo", values.profilePhotoKey, LIMITS.mediaKey) ??
      (values.profilePhotoKey.trim() !== "" &&
      !isMediaReference(values.profilePhotoKey)
        ? "Profile photo must be a B2 object key, a root-relative path, or an https URL."
        : null),
    passportPhotoKey:
      maxLengthError("Passport-size photo", values.passportPhotoKey, LIMITS.mediaKey) ??
      (values.passportPhotoKey.trim() !== "" &&
      !isMediaReference(values.passportPhotoKey)
        ? "Passport-size photo must be a B2 object key, a root-relative path, or an https URL."
        : null),
    resumeKey:
      maxLengthError("Resume key", resumeKey, LIMITS.mediaKey) ??
      (resumeKey !== "" && !isMediaReference(resumeKey)
        ? "Resume key must be a B2 object key, a root-relative path, or an https URL."
        : null),
    footerNote: maxLengthError("Footer note", values.footerNote, LIMITS.footerNote),
  });
}

/** Validates rows after removing fully blank "add new" rows. */
export function validateSocials(socials: SocialLink[]): FieldErrors {
  const entries: Record<string, string | null> = {};
  if (socials.length > MAX_SOCIAL_LINKS) {
    entries.socials = `Add at most ${MAX_SOCIAL_LINKS} social links.`;
  }
  socials.forEach((social, index) => {
    const label = social.label.trim();
    const href = social.href.trim();
    if (label === "" && href === "") return;
    entries[`social-${index}-label`] =
      requiredError("Label", label) ??
      maxLengthError("Label", label, LIMITS.socialLabel);
    entries[`social-${index}-href`] = isBlank(href)
      ? "URL is required."
      : href.length > LIMITS.url
        ? `URL must be ${LIMITS.url} characters or fewer.`
        : !isHttpUrl(href)
          ? "Enter a full URL starting with http:// or https://."
          : null;
  });
  return compactErrors(entries);
}

/** Validates rows after removing fully blank "add new" rows. */
export function validateImages(images: HeroImage[]): FieldErrors {
  const entries: Record<string, string | null> = {};
  if (images.length > MAX_HERO_IMAGES) {
    entries.images = `Add at most ${MAX_HERO_IMAGES} hero images.`;
  }
  images.forEach((image, index) => {
    const key = image.key.trim();
    const alt = image.alt.trim();
    if (key === "" && alt === "") return;
    if (key === "") {
      entries[`image-${index}-key`] = "Image key is required.";
    } else if (key.length > LIMITS.mediaKey) {
      entries[`image-${index}-key`] =
        `Image key must be ${LIMITS.mediaKey} characters or fewer.`;
    } else if (!isMediaReference(key)) {
      entries[`image-${index}-key`] =
        "Image key must be a B2 object key, a root-relative path, or an https URL.";
    }
    entries[`image-${index}-alt`] =
      requiredError("Alt text", alt) ??
      maxLengthError("Alt text", alt, LIMITS.imageAlt);
  });
  return compactErrors(entries);
}

export function experienceFormFromEntry(entry: ExperienceEntry): ExperienceFormValues {
  return {
    role: entry.role,
    organization: entry.organization,
    organizationUrl: entry.organizationUrl ?? "",
    location: entry.location ?? "",
    start: entry.start,
    end: entry.end,
    summary: entry.summary ?? "",
    highlights: (entry.highlights ?? []).join("\n"),
    tags: (entry.tags ?? []).join(", "),
  };
}

export function buildExperienceEntry(
  values: ExperienceFormValues,
  id: string,
): ExperienceEntry {
  const entry: ExperienceEntry = {
    id,
    role: values.role.trim(),
    organization: values.organization.trim(),
    start: values.start.trim(),
    end: values.end.trim(),
  };
  const organizationUrl = values.organizationUrl.trim();
  const location = values.location.trim();
  const summary = values.summary.trim();
  const highlights = parseLines(values.highlights);
  const tags = parseTags(values.tags);
  if (organizationUrl !== "") entry.organizationUrl = organizationUrl;
  if (location !== "") entry.location = location;
  if (summary !== "") entry.summary = summary;
  if (highlights.length > 0) entry.highlights = highlights;
  if (tags.length > 0) entry.tags = tags;
  return entry;
}

export function validateExperienceForm(values: ExperienceFormValues): FieldErrors {
  const highlights = parseLines(values.highlights);
  const tags = parseTags(values.tags);
  const organizationUrl = values.organizationUrl.trim();

  let highlightsError: string | null = null;
  if (highlights.length > LIMITS.highlightsPerRole) {
    highlightsError = `Add at most ${LIMITS.highlightsPerRole} highlights.`;
  } else {
    const tooLong = highlights.find((line) => line.length > LIMITS.highlight);
    if (tooLong !== undefined) {
      highlightsError = `Each highlight must be ${LIMITS.highlight} characters or fewer.`;
    }
  }

  let tagsError: string | null = null;
  if (tags.length > LIMITS.tagsPerRole) {
    tagsError = `Add at most ${LIMITS.tagsPerRole} tags.`;
  } else {
    const tooLong = tags.find((tag) => tag.length > LIMITS.tag);
    if (tooLong !== undefined) {
      tagsError = `Each tag must be ${LIMITS.tag} characters or fewer.`;
    }
  }

  return compactErrors({
    role:
      requiredError("Role", values.role) ??
      maxLengthError("Role", values.role, LIMITS.experienceRole),
    organization:
      requiredError("Organization", values.organization) ??
      maxLengthError("Organization", values.organization, LIMITS.organization),
    organizationUrl:
      organizationUrl.length > LIMITS.url
        ? `Organization URL must be ${LIMITS.url} characters or fewer.`
        : organizationUrl !== "" && !isHttpUrl(organizationUrl)
          ? "Enter a full URL starting with http:// or https://."
          : null,
    location: maxLengthError("Location", values.location, LIMITS.experienceLocation),
    start:
      requiredError("Start", values.start) ??
      maxLengthError("Start", values.start, LIMITS.period),
    end:
      requiredError("End", values.end) ??
      maxLengthError("End", values.end, LIMITS.period),
    summary: maxLengthError("Summary", values.summary, LIMITS.summary),
    highlights: highlightsError,
    tags: tagsError,
  });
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
  for (const [key, message] of Object.entries(validateImages(site.images))) {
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
