export interface SocialLink {
  label: string;
  href: string;
}

export interface HeroImage {
  /** Backblaze B2 object key (e.g. "images/portrait-1.webp") or a local path. */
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
  /** Backblaze B2 object key for the CV, or a local placeholder path. */
  resumeKey?: string;
  socials: SocialLink[];
  images: HeroImage[];
  experience: ExperienceEntry[];
  footerNote?: string;
}
