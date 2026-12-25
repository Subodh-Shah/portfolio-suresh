import { ChevronLeft, ChevronRight, FileText, Image as ImageIcon } from "lucide-react";
import { useRef, useState } from "react";

import type { HeroImage, SiteContent } from "../types/site";
import { isPlaceholderMedia, mediaDownloadUrl, mediaUrl } from "../utils/media";
import { DocumentCard, type PublicDocument } from "./DocumentCard";

interface HomeSectionsProps {
  site: SiteContent;
}

interface PhotoRecord extends HeroImage {
  title: string;
  previewUrl: string;
}

function getMediaUrls(key: string | undefined): { previewUrl: string; downloadUrl: string } | null {
  const previewUrl = mediaUrl(key);
  if (!key || previewUrl === null || isPlaceholderMedia(key, previewUrl)) return null;

  const downloadUrl = mediaDownloadUrl(key) ?? previewUrl;
  if (isPlaceholderMedia(key, downloadUrl)) return null;
  return { previewUrl, downloadUrl };
}

function getDocuments(site: SiteContent): PublicDocument[] {
  const cv = getMediaUrls(site.resumeKey);
  return cv === null ? [] : [{ id: "cv", title: "CV", detail: "PDF document", ...cv }];
}

function getPhotos(site: SiteContent): PhotoRecord[] {
  const photos: PhotoRecord[] = [];
  const seenKeys = new Set<string>();
  const addPhoto = (image: HeroImage, title: string) => {
    if (seenKeys.has(image.key)) return;
    const urls = getMediaUrls(image.key);
    if (urls === null) return;
    seenKeys.add(image.key);
    photos.push({ ...image, title, previewUrl: urls.previewUrl });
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

function PhotoCarousel({ photos }: { photos: PhotoRecord[] }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  function slidePosition(track: HTMLUListElement, index: number): number {
    const slide = track.children[index];
    if (!(slide instanceof HTMLElement)) return 0;
    const centered = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
    return Math.max(0, Math.min(centered, track.scrollWidth - track.clientWidth));
  }

  function goTo(index: number): void {
    const track = trackRef.current;
    if (track === null) return;
    const next = Math.max(0, Math.min(index, photos.length - 1));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: slidePosition(track, next), behavior: reducedMotion ? "instant" : "smooth" });
  }

  function updateActive(): void {
    const track = trackRef.current;
    if (track === null) return;
    let closest = 0;
    let distance = Infinity;
    photos.forEach((_, index) => {
      const currentDistance = Math.abs(track.scrollLeft - slidePosition(track, index));
      if (currentDistance < distance) {
        closest = index;
        distance = currentDistance;
      }
    });
    setActive(closest);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul
        ref={trackRef}
        role="list"
        aria-label="Photo carousel"
        tabIndex={0}
        onScroll={updateActive}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            goTo(active + (event.key === "ArrowRight" ? 1 : -1));
          }
        }}
        className="relative flex min-h-[18rem] flex-1 snap-x snap-mandatory gap-3 overflow-x-auto touch-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[24rem] lg:min-h-[28rem]"
      >
        {photos.map((photo, index) => (
          <li
            key={photo.key}
            className={`min-h-0 shrink-0 overflow-hidden rounded-xl border border-border bg-muted ${photos.length === 1 ? "w-full" : "w-[84%] sm:w-[80%]"} ${index === 0 ? "snap-start" : index === photos.length - 1 ? "snap-end" : "snap-center"}`}
          >
            <a
              href={photo.previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open photo: ${photo.title}`}
              className="block h-full touch-auto overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <img src={photo.previewUrl} alt={photo.alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </a>
          </li>
        ))}
      </ul>
      {photos.length > 1 && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1" aria-label="Choose a photo">
            {photos.map((photo, index) => (
              <button key={photo.key} type="button" onClick={() => goTo(index)} aria-label={`Go to photo ${index + 1}`} aria-current={active === index ? "true" : undefined} className="grid size-9 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className={`h-2 rounded-full ${active === index ? "w-5 bg-accent" : "w-2 bg-muted-foreground/50"}`} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous photo" className="btn btn-secondary size-11 p-0 disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-5" /></button>
            <button type="button" onClick={() => goTo(active + 1)} disabled={active === photos.length - 1} aria-label="Next photo" className="btn btn-secondary size-11 p-0 disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-5" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export function HomeSections({ site }: HomeSectionsProps) {
  const documents = getDocuments(site);
  const photos = getPhotos(site);
  const photoPreviews = photos.slice(0, 5);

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
            <ul role="list" aria-label="Available document files" className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {documents.slice(0, 5).map((record) => (
                <li key={record.id} className="min-w-0"><DocumentCard document={record} nested /></li>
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
            <PhotoCarousel key={photoPreviews.map((photo) => photo.key).join("|")} photos={photoPreviews} />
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
