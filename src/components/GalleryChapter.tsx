import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  X,
} from "lucide-react";

import type { SiteContent } from "../types/site";
import { mediaUrl } from "../utils/media";

type AlbumId = "all" | "photos" | "profile" | "documents";

interface GalleryItem {
  id: string;
  title: string;
  url: string;
  kind: "image" | "document";
  album: "photos" | "profile" | "documents";
  filename: string;
}

interface GalleryChapterProps {
  site: SiteContent;
}

const albumNames: Record<AlbumId, string> = {
  all: "All collections",
  photos: "Work photos",
  profile: "Profile pictures",
  documents: "Documents",
};

function isPlaceholder(key: string, url: string) {
  return /(?:^|\/)placeholders\//i.test(key) || /(?:^|\/)placeholders\//i.test(url);
}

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

function uniqueFilename(name: string, used: Set<string>) {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let candidate = name;
  let index = 2;
  while (used.has(candidate.toLowerCase())) candidate = `${base}-${index++}${ext}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

async function downloadOne(item: GalleryItem) {
  const response = await fetch(item.url, { mode: "cors", credentials: "omit" });
  if (!response.ok) throw new Error(`${item.title}: server returned ${response.status}.`);
  const blob = await response.blob();
  if (blob.size === 0) throw new Error(`${item.title}: the downloaded file was empty.`);
  const localUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = localUrl;
  anchor.download = item.filename;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(localUrl), 30_000);
}

export function GalleryChapter({ site }: GalleryChapterProps) {
  const [activeAlbum, setActiveAlbum] = useState<AlbumId>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dialogWasOpenRef = useRef(false);

  const items = useMemo(() => {
    const result: GalleryItem[] = [];
    site.images.forEach((image, index) => {
      const url = mediaUrl(image.key);
      if (!url || isPlaceholder(image.key, url)) return;
      result.push({
        id: `work-${index}-${url}`,
        title: image.alt.trim() || `Work photo ${index + 1}`,
        url,
        kind: "image",
        album: "photos",
        filename: filenameFor(url, `work-photo-${index + 1}.jpg`),
      });
    });

    const pictureKeys = [
      { key: site.profilePhotoKey, title: "Profile photo", fallback: "profile-photo.jpg" },
      { key: site.passportPhotoKey, title: "Passport-size photo", fallback: "passport-size-photo.jpg" },
    ];
    pictureKeys.forEach(({ key, title, fallback }) => {
      const url = mediaUrl(key);
      if (!key || !url || isPlaceholder(key, url)) return;
      result.push({
        id: `${title}-${url}`,
        title,
        url,
        kind: "image",
        album: "profile",
        filename: filenameFor(url, fallback),
      });
    });

    const resumeUrl = mediaUrl(site.resumeKey);
    if (site.resumeKey && resumeUrl && !isPlaceholder(site.resumeKey, resumeUrl)) {
      result.push({
        id: `resume-${resumeUrl}`,
        title: "CV / Resume",
        url: resumeUrl,
        kind: "document",
        album: "documents",
        filename: filenameFor(resumeUrl, "resume.pdf"),
      });
    }
    return result;
  }, [site]);

  const visibleItems = activeAlbum === "all" ? items : items.filter((item) => item.album === activeAlbum);
  const images = visibleItems.filter((item) => item.kind === "image");
  const allImageCount = items.filter((item) => item.kind === "image").length;
  const selected = items.find((item) => item.id === selectedId);
  const selectedImages = items.filter((item) => item.kind === "image");
  const selectedImageIndex = selected ? selectedImages.findIndex((item) => item.id === selected.id) : -1;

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
      await downloadOne(item);
      setNotice(`${item.filename} is ready to save.`);
    } catch {
      setNotice(`Could not download ${item.title}. The file host may block cross-origin downloads. Use “Open original” to view it, then save it from your browser.`);
    }
  }

  async function downloadAlbum(album: "photos" | "profile" | "all") {
    const selectedItems = items.filter((item) => {
      if (item.kind !== "image") return false;
      return album === "all" || item.album === album;
    });
    if (selectedItems.length === 0) {
      setNotice("There are no images in this collection yet.");
      return;
    }
    setBusy(true);
    setNotice("");
    const usedNames = new Set<string>();
    const archive: Record<string, Uint8Array> = {};
    const failures: string[] = [];
    for (const item of selectedItems) {
      try {
        const response = await fetch(item.url, { mode: "cors", credentials: "omit" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length === 0) throw new Error("empty response");
        const folder = item.album === "profile" ? "profile-pictures" : "work-photos";
        archive[`${folder}/${uniqueFilename(item.filename, usedNames)}`] = bytes;
      } catch {
        failures.push(item.title);
      }
    }
    if (Object.keys(archive).length > 0) {
      try {
        const { zipSync } = await import("fflate");
        const zipped = zipSync(archive, { level: 6 });
        const blob = new Blob([zipped], { type: "application/zip" });
        const localUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = localUrl;
        anchor.download = album === "all" ? "portfolio-images.zip" : `${album === "profile" ? "profile-pictures" : "work-photos"}.zip`;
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
    setNotice(failures.length > 0
      ? `Saved ${Object.keys(archive).length} image(s) in a ZIP. Could not fetch: ${failures.join(", ")}. Check the file host's CORS settings or download those items individually.`
      : `Downloaded ${Object.keys(archive).length} image(s) in a ZIP.`);
    setBusy(false);
  }

  return (
    <section id="gallery" aria-labelledby="gallery-heading" className="container-page pb-20 sm:pb-24">
      <div className="border-y border-border py-8 sm:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">The archive · Chapter 03</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
          <div>
            <h2 id="gallery-heading" className="font-serif text-[clamp(2.2rem,5vw,3.5rem)] font-semibold leading-none tracking-[-0.035em]">Gallery</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">A small library of photos and documents kept with this book.</p>
          </div>
          <span className="font-serif text-sm italic text-muted-foreground">{items.length} {items.length === 1 ? "item" : "items"}</span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label="Gallery collections" className="flex flex-wrap gap-2">
          {(Object.keys(albumNames) as AlbumId[]).map((album) => {
            const count = album === "all" ? items.length : items.filter((item) => item.album === album).length;
            return (
              <button key={album} type="button" aria-pressed={activeAlbum === album} onClick={() => setActiveAlbum(album)}
                className={`min-h-10 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeAlbum === album ? "border-foreground bg-foreground text-background" : "border-border bg-background hover:bg-muted"}`}>
                {albumNames[album]} <span className="ml-1 opacity-65">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary" type="button" disabled={busy || items.filter((item) => item.kind === "image" && item.album === "photos").length === 0} onClick={() => void downloadAlbum("photos")}><Archive aria-hidden="true" className="size-4" />Download work photos</button>
          <button className="btn btn-secondary" type="button" disabled={busy || items.filter((item) => item.kind === "image" && item.album === "profile").length === 0} onClick={() => void downloadAlbum("profile")}><Archive aria-hidden="true" className="size-4" />Download profile pictures</button>
          <button className="btn btn-primary" type="button" disabled={busy || allImageCount === 0} onClick={() => void downloadAlbum("all")}><Archive aria-hidden="true" className="size-4" />{busy ? "Preparing ZIP…" : "Download all images"}</button>
        </div>
      </div>

      {notice && <p role="status" aria-live="polite" className="mt-4 rounded-xl border border-border bg-muted/50 p-3 text-sm leading-relaxed">{notice}</p>}

      {visibleItems.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <ImageIcon aria-hidden="true" className="mx-auto size-7 text-muted-foreground" />
          <h3 className="mt-3 font-serif text-xl font-semibold">This collection is waiting to be written.</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">There are no files in this collection yet. Add real photos or documents from the admin to see them here.</p>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {visibleItems.some((item) => item.kind === "image") && (
            <section aria-labelledby="gallery-images-heading">
              <div className="mb-4 flex items-center gap-3"><ImageIcon aria-hidden="true" className="size-4 text-muted-foreground" /><h3 id="gallery-images-heading" className="font-serif text-xl font-semibold">{activeAlbum === "profile" ? "Profile pictures" : activeAlbum === "photos" ? "Work photos" : "Images"}</h3><span className="text-sm text-muted-foreground">{images.length}</span></div>
              <ul role="list" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {images.map((item) => (
                  <li key={item.id} className="min-w-0">
                    <article className="group overflow-hidden rounded-2xl border border-border bg-card">
                      <button type="button" onClick={() => setSelectedId(item.id)} aria-label={`Preview ${item.title}`} className="block w-full overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                        <img src={item.url} alt={item.title} loading="lazy" decoding="async" className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.025] ${item.album === "profile" ? "aspect-[3/4]" : "aspect-[4/3]"}`} />
                      </button>
                      <div className="p-3 sm:p-4">
                        <p className="truncate text-sm font-medium" title={item.title}>{item.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{item.album === "profile" ? "Profile picture" : "Work photo"}</p>
                        <button type="button" onClick={() => void saveItem(item)} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-full border border-border px-3 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Download aria-hidden="true" className="size-3.5" />Save to Phone / Download</button>
                        <a href={item.url} target="_blank" rel="noopener noreferrer" className="ml-3 inline-flex min-h-9 items-center text-xs font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Open original</a>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {visibleItems.some((item) => item.kind === "document") && (
            <section aria-labelledby="gallery-documents-heading">
              <div className="mb-4 flex items-center gap-3"><FileText aria-hidden="true" className="size-4 text-muted-foreground" /><h3 id="gallery-documents-heading" className="font-serif text-xl font-semibold">Documents</h3></div>
              <ul role="list" className="grid gap-3 sm:grid-cols-2">
                {visibleItems.filter((item) => item.kind === "document").map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-muted"><FileText aria-hidden="true" className="size-5" /></span>
                    <div className="min-w-0 flex-1"><h4 className="font-medium">{item.title}</h4><p className="mt-1 truncate text-xs text-muted-foreground">{item.filename} · PDF</p></div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" onClick={() => void saveItem(item)} className="btn btn-secondary"><Download aria-hidden="true" className="size-4" />Save to Phone / Download</button>
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Open original</a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {selected && selected.kind === "image" && (
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`Image preview: ${selected.title}`} onClick={(event) => { if (event.target === event.currentTarget) setSelectedId(null); }} className="fixed inset-0 z-[100] grid place-items-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="relative flex max-h-[90dvh] w-full max-w-5xl flex-col items-center">
            <div className="mb-3 flex w-full items-center justify-between gap-3 text-white"><p className="truncate text-sm font-medium">{selected.title}</p><button ref={closeButtonRef} type="button" onClick={() => setSelectedId(null)} aria-label="Close image preview" className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><X aria-hidden="true" className="size-5" /></button></div>
            <img src={selected.url} alt={selected.title} className="max-h-[calc(90dvh-7rem)] max-w-full rounded-xl object-contain shadow-2xl" />
            <div className="mt-3 flex items-center gap-3">
              <button type="button" onClick={() => { const next = (selectedImageIndex - 1 + selectedImages.length) % selectedImages.length; setSelectedId(selectedImages[next]?.id ?? null); }} aria-label="Previous image" className="grid size-11 place-items-center rounded-full border border-white/30 text-white hover:bg-white/10"><ChevronLeft aria-hidden="true" /></button>
              <button type="button" onClick={() => void saveItem(selected)} className="btn btn-secondary border-white/30 bg-white/10 text-white hover:bg-white/20"><Download aria-hidden="true" className="size-4" />Save to Phone / Download</button>
              <a href={selected.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-white underline underline-offset-4">Open original</a>
              <button type="button" onClick={() => { const next = (selectedImageIndex + 1) % selectedImages.length; setSelectedId(selectedImages[next]?.id ?? null); }} aria-label="Next image" className="grid size-11 place-items-center rounded-full border border-white/30 text-white hover:bg-white/10"><ChevronRight aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
