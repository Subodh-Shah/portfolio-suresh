export interface SocialLink {
  label: string;
  href: string;
}

export interface HeroImage {
  /** Backblaze B2 object key (e.g. "public/portfolio/profile/2026/06/<uuid>.webp") or a local path. */
  key: string;
  alt: string;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  organization: string;
  organizationUrl?: string;
  location?: string;
  start: string;
  end: string;
  summary?: string;
  highlights?: string[];
  tags?: string[];
}

export interface SiteContent {
  name: string;
  role: string;
  location: string;
  intro: string;
  email?: string;
  /** B2 object key, external URL, or local path for the profile photo. */
  profilePhotoKey?: string;
  /** B2 object key, external URL, or local path for a passport-size photo. */
  passportPhotoKey?: string;
  /** Backblaze B2 object key, external URL, or local placeholder path for the CV. */
  resumeKey?: string;
  socials: SocialLink[];
  images: HeroImage[];
  experience: ExperienceEntry[];
  footerNote?: string;
}

/** Saved site content plus audit metadata from Firestore's site/public doc. */
export interface SavedSite {
  site: SiteContent;
  updatedAt: Date | null;
}
