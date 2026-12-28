import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  X,
} from "lucide-react";

import type { SiteContent } from "../types/site";
import { usePageScrollLock } from "../hooks/usePageScrollLock";
import { publicPhotos } from "../utils/publicMedia";
import { createPhotoArchive } from "../utils/photoArchive";
import { appLog } from "../utils/appLog";
import { DownloadLocationHelp } from "./DownloadLocationHelp";
import { PublicImage } from "./PublicImage";

export type PhotoGallerySite = SiteContent;

type AlbumId = "all" | "photos" | "profile" | "passport";

interface GalleryItem {
  id: string;
  title: string;
  url: string;
  downloadUrl: string;
  originalUrl: string;
  thumbnailUrl: string;
  album: "photos" | "profile" | "passport";
  filename: string;
}

interface GalleryChapterProps {
  site: PhotoGallerySite;
}

const albumNames: Record<AlbumId, string> = {
  all: "All photos",
  photos: "Work photos",
  profile: "Portfolio portrait",
  passport: "Passport-size photo",
};

const albumDownloadLabels = {
  all: "Download all photos",
  photos: "Download work photos",
  profile: "Download portrait",
  passport: "Download passport photo",
} as const;

function filenameFor(url: string, fallback: string) {
  try {
    const pathname = new URL(url, window.location.href).pathname;
    const candidate = decodeURIComponent(pathname.split("/").filter(Boolean).at(-1) ?? "");
    if (candidate && candidate.includes(".")) return candidate.replace(/[\\/:*?"<>|]/g, "-");
  } catch {
    // Use the stable fallback below for non-URL media references.
  }
  return fallback;
}

async function downloadOne(item: GalleryItem): Promise<"downloaded" | "direct"> {
  let blob: Blob;
  try {
    const response = await fetch(item.downloadUrl, { mode: "cors", credentials: "omit" });
    if (!response.ok) {
      appLog("warn", "photo-download", "original-fetch-failed", response.status);
      throw new Error("Original fetch failed");
    }
    blob = await response.blob();
    if (blob.size === 0) throw new Error(`${item.title}: the downloaded file was empty.`);
  } catch {
    appLog("warn", "photo-download", "direct-download-fallback");
    // A top-level request does not require CORS. The private-media route sets
    // Content-Disposition: attachment so this still downloads when fetch is blocked.
    const fallback = document.createElement("a");
    fallback.href = item.downloadUrl;
    fallback.download = item.filename;
    fallback.rel = "noopener noreferrer";
    document.body.append(fallback);
    fallback.click();
    fallback.remove();
    return "direct";
  }

  const localUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = localUrl;
  anchor.download = item.filename;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(localUrl), 30_000);
  return "downloaded";
}

export function GalleryChapter({ site }: GalleryChapterProps) {
  const [activeAlbum, setActiveAlbum] = useState<AlbumId>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dialogWasOpenRef = useRef(false);

  const items = useMemo(() => {
    const result: GalleryItem[] = publicPhotos(site).map((photo, index) => ({
      id: photo.key,
      title: photo.alt,
      url: photo.previewUrl,
      thumbnailUrl: photo.thumbnailUrl,
      originalUrl: photo.originalUrl,
      downloadUrl: photo.downloadUrl,
      album: photo.category === "work" ? "photos" : photo.category === "portrait" ? "profile" : "passport",
      filename: filenameFor(photo.key, `photo-${index + 1}`),
    }));
    return result;
  }, [site]);

  const availableAlbums = Object.keys(albumNames) as AlbumId[];
  const visibleItems = activeAlbum === "all" ? items : items.filter((item) => item.album === activeAlbum);
  const downloadableAlbum = activeAlbum;
  const downloadableCount = items.filter((item) => downloadableAlbum === "all" || item.album === downloadableAlbum).length;
  const images = visibleItems;
  const selected = items.find((item) => item.id === selectedId);
  const selectedImages = items;
  const selectedImageIndex = selected ? selectedImages.findIndex((item) => item.id === selected.id) : -1;
  const previewOpen = selected !== undefined;

  usePageScrollLock(previewOpen);

  useEffect(() => {
    if (selectedId === null) {
      if (dialogWasOpenRef.current) {
        dialogWasOpenRef.current = false;
        returnFocusRef.current?.focus();
        returnFocusRef.current = null;
      }
      return;
    }
    if (!dialogWasOpenRef.current) {
      dialogWasOpenRef.current = true;
      returnFocusRef.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
      dialogRef.current?.showModal();
      closeButtonRef.current?.focus();
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSelectedId(null);
      }
      if (event.key === "ArrowLeft" && selectedImages.length > 1) {
        const next = (selectedImageIndex - 1 + selectedImages.length) % selectedImages.length;
        setSelectedId(selectedImages[next]?.id ?? null);
      }
      if (event.key === "ArrowRight" && selectedImages.length > 1) {
        const next = (selectedImageIndex + 1) % selectedImages.length;
        setSelectedId(selectedImages[next]?.id ?? null);
      }
      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, selectedImageIndex, selectedImages]);

  async function saveItem(item: GalleryItem) {
    setNotice("");
    try {
      const result = await downloadOne(item);
      if (result === "downloaded") setNotice(`${item.filename} was sent to your browser downloads.`);
      else setNotice(`Download started for ${item.filename}.`);
    } catch {
      setNotice(`Could not download ${item.title}. Open the original file and use your browser’s Save or Download option.`);
    }
  }

  async function downloadAlbum(album: "photos" | "profile" | "passport" | "all") {
    const selectedItems = items.filter((item) => album === "all" || item.album === album);
    if (selectedItems.length === 0) {
      setNotice("There are no images in this collection yet.");
      return;
    }
    setBusy(true);
    setNotice("");
    let result: Awaited<ReturnType<typeof createPhotoArchive>>;
    try {
      result = await createPhotoArchive(selectedItems);
    } catch {
      appLog("warn", "photo-download", "archive-creation-failed");
      setNotice("The image archive could not be created. Try downloading the images individually.");
      setBusy(false);
      return;
    }
    if (result.bytes !== null) {
      try {
        const zipped = result.bytes;
        const blob = new Blob([zipped], { type: "application/zip" });
        const localUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = localUrl;
        const archiveName = album === "all"
          ? "portfolio-photos.zip"
          : album === "profile"
            ? "portfolio-portrait.zip"
            : album === "passport"
              ? "passport-size-photo.zip"
              : "work-photos.zip";
        anchor.download = archiveName;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(localUrl), 30_000);
      } catch {
        setNotice("The image archive could not be created. Try downloading the images individually.");
        setBusy(false);
        return;
      }
    }
    setNotice(result.failures.length > 0
      ? `Saved ${result.count} image(s) in a ZIP. Could not fetch: ${result.failures.join(", ")}. Check the file host's CORS settings or download those items individually.`
      : `Downloaded ${result.count} photo(s) in a ZIP.`);
    setBusy(false);
  }

  return (
    <section id="gallery" aria-labelledby="gallery-heading" className="container-page pb-20 sm:pb-24">
      <div className="border-y border-border py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 id="gallery-heading" className="font-serif text-[clamp(2.2rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.035em]">Photos</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Work photos, portfolio portrait, and passport-size photo.
          </p>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label="Gallery collections" className="flex flex-wrap gap-2">
          {availableAlbums.map((album) => {
            const count = album === "all" ? items.length : items.filter((item) => item.album === album).length;
            return (
              <button key={album} type="button" aria-pressed={activeAlbum === album} onClick={() => setActiveAlbum(album)}
                className={`min-h-11 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeAlbum === album ? "border-accent bg-accent text-accent-foreground" : "border-border bg-background hover:bg-muted"}`}>
                {albumNames[album]} <span className="ml-1 opacity-65">{count}</span>
              </button>
            );
          })}
        </div>
        {downloadableAlbum !== null && (
          <button
            className={`btn ${downloadableAlbum === "all" ? "btn-primary" : "btn-secondary"}`}
            type="button"
            disabled={busy || downloadableCount === 0}
            onClick={() => void downloadAlbum(downloadableAlbum)}
          >
            <Archive aria-hidden="true" className="size-4" />
            {busy ? "Preparing ZIP…" : albumDownloadLabels[downloadableAlbum]}
          </button>
        )}
      </div>

      {notice && <p role="status" aria-live="polite" className="mt-4 rounded-xl border border-border bg-muted/50 p-3 text-sm leading-relaxed">{notice}</p>}
      <DownloadLocationHelp />

      {visibleItems.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <ImageIcon aria-hidden="true" className="mx-auto size-7 text-muted-foreground" />
          <h2 className="mt-3 font-serif text-xl font-semibold">No files here yet.</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Add photos in the admin to show them here.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          <section aria-labelledby="gallery-images-heading">
              <div className="mb-4 flex items-center gap-3"><ImageIcon aria-hidden="true" className="size-4 text-muted-foreground" /><h2 id="gallery-images-heading" className="font-serif text-xl font-semibold">{activeAlbum === "profile" ? "Portfolio portrait" : activeAlbum === "passport" ? "Passport-size photo" : activeAlbum === "photos" ? "Work photos" : "Photos"}</h2><span className="text-sm text-muted-foreground">{images.length}</span></div>
              <ul
                role="list"
                aria-label="Photo collection"
                className="grid grid-cols-1 touch-auto gap-4 md:grid-cols-3 lg:grid-cols-4"
              >
                {images.map((item) => (
                  <li key={item.id} className="min-w-0">
                    <article className="group relative overflow-hidden rounded-2xl border border-border bg-card">
                      <div className="relative">
                        <button type="button" onClick={() => setSelectedId(item.id)} aria-label={`Preview ${item.title}`} className="block w-full touch-auto overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                          <PublicImage src={item.thumbnailUrl} fallbackSrc={item.originalUrl} srcSet={item.thumbnailUrl !== item.url ? `${item.thumbnailUrl} 640w, ${item.url} 1600w` : undefined} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 100vw" alt={item.title} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.025]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveItem(item)}
                          aria-label={`Download ${item.title}`}
                          title="Download photo"
                          className="absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-full border border-border/80 bg-card/95 text-foreground shadow-md backdrop-blur-sm transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <Download aria-hidden="true" className="size-4 text-accent" />
                        </button>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
          </section>
        </div>
      )}

      {selected && (
        <dialog ref={dialogRef} aria-label={`Image preview: ${selected.title}`} onCancel={(event) => { event.preventDefault(); setSelectedId(null); }} onClick={(event) => { if (event.target === event.currentTarget) setSelectedId(null); }} className="fixed inset-0 m-0 grid h-dvh max-h-none w-screen max-w-none place-items-center overscroll-none border-0 bg-black/85 p-4 text-white backdrop:bg-black">
          <div className="relative flex max-h-[90dvh] w-full max-w-5xl flex-col items-center">
            <div className="mb-3 flex w-full items-center justify-between gap-3 text-white"><p className="truncate text-sm font-medium">{selected.title}</p><button ref={closeButtonRef} type="button" onClick={() => setSelectedId(null)} aria-label="Close image preview" className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><X aria-hidden="true" className="size-5" /></button></div>
            <PublicImage src={selected.url} fallbackSrc={selected.originalUrl} alt={selected.title} className="max-h-[calc(90dvh-7rem)] max-w-full rounded-xl object-contain shadow-2xl" />
            <div className="mt-3 flex items-center gap-3">
              <button type="button" onClick={() => { const next = (selectedImageIndex - 1 + selectedImages.length) % selectedImages.length; setSelectedId(selectedImages[next]?.id ?? null); }} aria-label="Previous image" className="grid size-11 place-items-center rounded-full border border-white/30 text-white hover:bg-white/10"><ChevronLeft aria-hidden="true" /></button>
              <button type="button" onClick={() => void saveItem(selected)} className="btn btn-secondary border-white/30 bg-white/10 text-white hover:bg-white/20"><Download aria-hidden="true" className="size-4" />Download photo</button>
              <a href={selected.originalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-white underline underline-offset-4">Open original</a>
              <button type="button" onClick={() => { const next = (selectedImageIndex + 1) % selectedImages.length; setSelectedId(selectedImages[next]?.id ?? null); }} aria-label="Next image" className="grid size-11 place-items-center rounded-full border border-white/30 text-white hover:bg-white/10"><ChevronRight aria-hidden="true" /></button>
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}
