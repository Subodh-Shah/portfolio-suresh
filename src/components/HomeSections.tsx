import { Download, FileText, Image as ImageIcon } from "lucide-react";

import type { HeroImage, SiteContent } from "../types/site";
import { isPlaceholderMedia, mediaDownloadUrl, mediaUrl } from "../utils/media";
import { CvPreview } from "./CvPreview";

interface HomeSectionsProps {
  site: SiteContent;
}

interface DocumentRecord {
  id: "cv" | "profile" | "passport";
  title: string;
  detail: string;
  previewUrl: string;
  downloadUrl: string;
}

interface PhotoRecord extends HeroImage {
  title: string;
  previewUrl: string;
  downloadUrl: string;
}

function getMediaUrls(key: string | undefined): { previewUrl: string; downloadUrl: string } | null {
  const previewUrl = mediaUrl(key);
  if (!key || previewUrl === null || isPlaceholderMedia(key, previewUrl)) return null;

  const downloadUrl = mediaDownloadUrl(key) ?? previewUrl;
  if (isPlaceholderMedia(key, downloadUrl)) return null;
  return { previewUrl, downloadUrl };
}

function getDocuments(site: SiteContent): DocumentRecord[] {
  const documents: DocumentRecord[] = [];
  const cv = getMediaUrls(site.resumeKey);
  const portrait = getMediaUrls(site.profilePhotoKey);
  const passportPhoto = getMediaUrls(site.passportPhotoKey);

  if (cv !== null) {
    documents.push({
      id: "cv",
      title: "CV",
      detail: "PDF document",
      ...cv,
    });
  }
  if (portrait !== null) {
    documents.push({
      id: "profile",
      title: "Portfolio portrait",
      detail: "Profile photo",
      ...portrait,
    });
  }
  if (passportPhoto !== null) {
    documents.push({
      id: "passport",
      title: "Passport-size photo",
      detail: "For forms and printing",
      ...passportPhoto,
    });
  }

  return documents;
}

function getPhotos(site: SiteContent): PhotoRecord[] {
  const photos: PhotoRecord[] = [];
  const seenKeys = new Set<string>();
  const addPhoto = (image: HeroImage, title: string) => {
    if (seenKeys.has(image.key)) return;
    const urls = getMediaUrls(image.key);
    if (urls === null) return;
    seenKeys.add(image.key);
    photos.push({ ...image, title, ...urls });
  };

  if (site.profilePhotoKey) {
    addPhoto(
      { key: site.profilePhotoKey, alt: `Portfolio portrait of ${site.name}` },
      "Portfolio portrait",
    );
  }
  if (site.passportPhotoKey) {
    addPhoto(
      { key: site.passportPhotoKey, alt: `Passport-size photo of ${site.name}` },
      "Passport-size photo",
    );
  }
  site.images.forEach((image, index) => {
    const fallbackAlt = `Work photo ${index + 1}`;
    addPhoto(image, image.alt.trim() || fallbackAlt);
  });

  return photos;
}

function BrowseAllLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      aria-label={`Browse all ${label.toLowerCase()}`}
      className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
    >
      Browse all
    </a>
  );
}

function DocumentRow({ record }: { record: DocumentRecord }) {
  const Icon = record.id === "cv" ? FileText : ImageIcon;

  return (
    <li className="flex min-w-0 items-center gap-3 py-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/65 text-accent">
        <Icon aria-hidden="true" className="size-4" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{record.title}</span>
        <span className="block truncate text-xs text-muted-foreground">{record.detail}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {record.id === "cv" && (
          <CvPreview previewUrl={record.previewUrl} downloadUrl={record.downloadUrl} />
        )}
        <a
          href={record.downloadUrl}
          download
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Download ${record.title}`}
          title={`Download ${record.title}`}
          className="grid size-11 place-items-center rounded-full border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <Download aria-hidden="true" className="size-4 text-accent" strokeWidth={1.8} />
        </a>
      </span>
    </li>
  );
}

export function HomeSections({ site }: HomeSectionsProps) {
  const documents = getDocuments(site);
  const photos = getPhotos(site);
  const photoPreviews = photos.slice(0, 4);

  return (
    <div className="container-page space-y-14 pb-14 sm:space-y-20 sm:pb-16">
      <section
        id="documents"
        aria-labelledby="home-documents-heading"
        className="flex min-h-[calc(100svh-6rem)] flex-col scroll-mt-24"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Document library
            </p>
            <h2
              id="home-documents-heading"
              className="font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold leading-tight tracking-[-0.02em]"
            >
              Documents
            </h2>
          </div>
          <p className="inline-flex min-h-8 items-center rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground tabular-nums">
            {documents.length} {documents.length === 1 ? "file" : "files"}
          </p>
        </div>

        <div className="panel mt-5 flex min-h-0 flex-1 flex-col p-4 sm:p-5">
          {documents.length > 0 ? (
            <ul role="list" aria-label="Available document files" className="divide-y divide-border/70">
              {documents.slice(0, 3).map((record) => (
                <DocumentRow key={record.id} record={record} />
              ))}
            </ul>
          ) : (
            <div className="flex min-h-48 flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dotted border-border px-5 text-center">
              <FileText aria-hidden="true" className="size-6 text-muted-foreground" strokeWidth={1.7} />
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                No public documents have been added yet.
              </p>
            </div>
          )}

          <div className="mt-auto flex justify-end border-t border-border/80 pt-3">
            <BrowseAllLink href="/documents" label="documents" />
          </div>
        </div>
      </section>

      <section
        id="photos"
        aria-labelledby="home-photos-heading"
        className="flex min-h-[calc(100svh-6rem)] flex-col scroll-mt-24"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Photo gallery
            </p>
            <h2
              id="home-photos-heading"
              className="font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold leading-tight tracking-[-0.02em]"
            >
              Photos
            </h2>
          </div>
          <p className="inline-flex min-h-8 items-center rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground tabular-nums">
            {photos.length} {photos.length === 1 ? "photo" : "photos"}
          </p>
        </div>

        <div className="panel mt-5 flex min-h-0 flex-1 flex-col p-4 sm:p-5">
          {photoPreviews.length > 0 ? (
            <ul
              role="list"
              aria-label="Photo previews; swipe horizontally on small screens to see more"
              className="grid min-w-0 grid-flow-col auto-cols-[88%] gap-2 overflow-x-auto overscroll-x-contain snap-x snap-mandatory pb-2 touch-pan-x md:grid-flow-row md:auto-cols-auto md:grid-cols-4 md:overflow-visible md:pb-0"
            >
              {photoPreviews.map((photo) => (
                <li key={photo.key} className="min-w-0 snap-start overflow-hidden rounded-xl border border-border bg-muted/50">
                  <a
                    href={photo.previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${photo.title} in a new tab`}
                    className="group block overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={photo.alt}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.025]"
                    />
                  </a>
                  <div className="flex min-w-0 items-center justify-between gap-2 px-2.5 py-2">
                    <span className="min-w-0 truncate text-xs font-medium">{photo.title}</span>
                    <a
                      href={photo.downloadUrl}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Download ${photo.title}`}
                      title={`Download ${photo.title}`}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Download aria-hidden="true" className="size-4 text-accent" strokeWidth={1.8} />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex min-h-48 flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dotted border-border px-5 text-center">
              <ImageIcon aria-hidden="true" className="size-6 text-muted-foreground" strokeWidth={1.7} />
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                No photos have been added yet.
              </p>
            </div>
          )}

          <div className="mt-auto flex justify-end border-t border-border/80 pt-3">
            <BrowseAllLink href="/photos" label="photos" />
          </div>
        </div>
      </section>
    </div>
  );
}
