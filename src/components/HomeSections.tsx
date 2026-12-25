import { ChevronLeft, ChevronRight, FileText, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import type { HeroImage, SiteContent } from "../types/site";
import { isPlaceholderMedia, mediaDownloadUrl, mediaUrl } from "../utils/media";
import { DocumentCard, type PublicDocument } from "./DocumentCard";
import { PublicImage } from "./PublicImage";

interface HomeSectionsProps {
  site: SiteContent;
  onNavigate: (path: string) => void;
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

  site.images.forEach((image, index) => {
    if (image.key === site.profilePhotoKey || image.key === site.passportPhotoKey) return;
    const fallbackAlt = `Work photo ${index + 1}`;
    addPhoto(image, image.alt.trim() || fallbackAlt);
  });

  return photos;
}

function BrowseAllLink({ href, label, onNavigate }: { href: string; label: string; onNavigate: (path: string) => void }) {
  return (
    <a
      href={href}
      onClick={(event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onNavigate(href);
      }}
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
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});
  const [canScroll, setCanScroll] = useState(photos.length > 1);
  const initialPhotosReady = photos.slice(0, 2).every((photo) => ratios[photo.key] || failedPhotos[photo.key]);

  useEffect(() => {
    const track = trackRef.current;
    if (track === null) return;
    const measure = () => {
      setCanScroll(track.scrollWidth > track.clientWidth + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    for (const slide of track.children) observer.observe(slide);
    measure();
    return () => observer.disconnect();
  }, [photos]);

  function slidePosition(track: HTMLUListElement, index: number): number {
    const slide = track.children[index];
    if (!(slide instanceof HTMLElement)) return 0;
    const alignment = window.getComputedStyle(slide).scrollSnapAlign;
    const position = alignment === "start"
      ? slide.offsetLeft
      : alignment === "end"
        ? slide.offsetLeft + slide.offsetWidth - track.clientWidth
        : slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
    return Math.max(0, Math.min(position, track.scrollWidth - track.clientWidth));
  }

  function goTo(index: number): void {
    const track = trackRef.current;
    if (track === null) return;
    const next = Math.max(0, Math.min(index, photos.length - 1));
    setActive(next);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: slidePosition(track, next), behavior: reducedMotion ? "instant" : "smooth" });
  }

  function updateActive(): void {
    const track = trackRef.current;
    if (track === null) return;
    if (track.scrollWidth <= track.clientWidth + 1) return;
    if (track.scrollLeft <= 1) {
      setActive(0);
      return;
    }
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 1) {
      setActive(photos.length - 1);
      return;
    }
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
    <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-none">
      <div className="relative min-w-0">
      {!initialPhotosReady && (
        <div role="status" className="absolute inset-0 grid place-items-center rounded-xl border border-border bg-background text-muted-foreground">
          <ImageIcon aria-hidden="true" className="size-6" />
          <span className="sr-only">Loading photos</span>
        </div>
      )}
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
        className={`relative flex w-full min-w-0 flex-none items-center snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain touch-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [--photo-frame-height:max(16.2rem,calc(90svh_-_16.2rem))] sm:[--photo-frame-height:max(21.6rem,calc(90svh_-_16.2rem))] lg:[--photo-frame-height:clamp(22rem,32vw,30rem)] h-[var(--photo-frame-height)] ${initialPhotosReady ? "" : "invisible"} ${canScroll ? "" : "[justify-content:safe_center]"}`}
      >
        {photos.map((photo, index) => {
          const ratio = ratios[photo.key] ?? 4 / 3;
          return (
            <li
              key={photo.key}
              style={{
                "--photo-ratio": ratio,
                "--photo-width-limit": photos.length === 1 ? "100%" : "80%",
                "--photo-mobile-width-limit": photos.length === 1 ? "100%" : "88%",
              } as CSSProperties}
              className={`relative h-full min-h-0 shrink-0 overflow-hidden rounded-xl border border-border bg-background ${ratios[photo.key] ? "w-[min(var(--photo-mobile-width-limit),calc(var(--photo-frame-height)*var(--photo-ratio)))] max-lg:portrait:w-[calc(var(--photo-frame-height)*var(--photo-ratio))]" : "w-4/5"} lg:w-[min(var(--photo-width-limit),calc(var(--photo-frame-height)*var(--photo-ratio)))] ${!ratios[photo.key] && !failedPhotos[photo.key] ? "lg:invisible" : ""} ${index === 0 ? "snap-start" : index === photos.length - 1 ? "snap-start lg:snap-end" : "snap-start lg:snap-center"}`}
            >
              {!ratios[photo.key] && (
                <div className="absolute inset-0 grid place-items-center text-muted-foreground" role={failedPhotos[photo.key] ? "status" : undefined}>
                  {failedPhotos[photo.key] ? <span className="text-sm">Photo unavailable</span> : <ImageIcon aria-hidden="true" className="size-6" />}
                </div>
              )}
              <a
                href={photo.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open photo: ${photo.title}`}
                tabIndex={ratios[photo.key] ? undefined : -1}
                aria-hidden={ratios[photo.key] ? undefined : true}
                className={`absolute inset-0 block touch-auto overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${ratios[photo.key] ? "" : "invisible"}`}
              >
                <PublicImage
                  src={photo.previewUrl}
                  alt={photo.alt}
                  loading={index < 2 ? "eager" : "lazy"}
                  decoding="async"
                  className="h-full w-full object-contain"
                  onError={() => setFailedPhotos((current) => ({ ...current, [photo.key]: true }))}
                  onLoad={(event) => {
                    const { naturalWidth, naturalHeight } = event.currentTarget;
                    if (naturalWidth > 0 && naturalHeight > 0) {
                      const nextRatio = naturalWidth / naturalHeight;
                      setRatios((current) => current[photo.key] === nextRatio ? current : { ...current, [photo.key]: nextRatio });
                    }
                  }}
                />
              </a>
            </li>
          );
        })}
      </ul>
      </div>
      {canScroll && photos.length > 1 && (
        <div className="mt-3 mb-4 flex items-center justify-between gap-3">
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

export function HomeSections({ site, onNavigate }: HomeSectionsProps) {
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
            <BrowseAllLink href="/documents" label="documents" onNavigate={onNavigate} />
          </div>
        </div>
      </section>

      <section
        id="photos"
        aria-labelledby="home-photos-heading"
        className={`flex flex-col scroll-mt-24 ${photoPreviews.length === 0 ? "min-h-[calc(100svh-6rem)] lg:min-h-0" : ""}`}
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

        <div className="panel mt-5 flex min-h-0 flex-1 flex-col p-4 sm:p-5 lg:flex-none">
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
            <BrowseAllLink href="/photos" label="photos" onNavigate={onNavigate} />
          </div>
        </div>
      </section>
    </div>
  );
}
