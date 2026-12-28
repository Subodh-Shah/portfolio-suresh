import type { SiteContent } from "../types/site";
import { isPlaceholderMedia, mediaDownloadUrl, mediaUrl } from "./media";

export type PhotoCategory = "work" | "passport" | "portrait";
export interface PublicPhoto {
  key: string;
  alt: string;
  category: PhotoCategory;
  previewUrl: string;
  thumbnailUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

export function publicPhoto(key: string | undefined, alt: string, category: PhotoCategory, display?: string, thumbnail?: string): PublicPhoto | null {
  const originalUrl = mediaUrl(key);
  if (!key || !originalUrl || isPlaceholderMedia(key, originalUrl)) return null;
  return {
    key, alt, category, originalUrl,
    previewUrl: mediaUrl(display) ?? originalUrl,
    thumbnailUrl: mediaUrl(thumbnail) ?? mediaUrl(display) ?? originalUrl,
    downloadUrl: mediaDownloadUrl(key) ?? originalUrl,
  };
}

export function publicPhotos(site: SiteContent): PublicPhoto[] {
  const result: PublicPhoto[] = [];
  const add = (photo: PublicPhoto | null) => {
    if (photo && !result.some(item => item.key === photo.key)) result.push(photo);
  };
  for (const file of site.files) {
    if (file.type === "document") continue;
    const category = file.type === "work-photo" ? "work" : "passport";
    add(publicPhoto(file.originalKey, file.alt || (category === "work" ? "Work photo" : "Passport-size photo"), category, file.displayKey, file.thumbnailKey));
  }
  add(publicPhoto(site.profilePhotoKey, "Portfolio portrait", "portrait", site.profilePhotoDisplayKey, site.profilePhotoThumbnailKey));
  return result;
}

export function publicDocuments(site: SiteContent) {
  const documents: { id: string; title: string; detail: string; previewUrl: string; downloadUrl: string }[] = [];
  const add = (key: string | undefined, title: string) => {
    const url = mediaUrl(key);
    if (!key || !url || isPlaceholderMedia(key, url) || documents.some(item => item.id === key)) return;
    documents.push({ id: key, title, detail: "PDF document", previewUrl: url, downloadUrl: mediaDownloadUrl(key) ?? url });
  };
  add(site.resumeKey, "CV");
  for (const file of site.files) if (file.type === "document") add(file.originalKey, file.title || "Document");
  return documents;
}
