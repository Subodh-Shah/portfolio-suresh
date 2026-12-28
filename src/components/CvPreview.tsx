import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FileText, LoaderCircle, X } from "lucide-react";
import { usePageScrollLock } from "../hooks/usePageScrollLock";

interface CvPreviewProps {
  title?: string;
  previewUrl: string;
  downloadUrl: string;
}

export function CvPreview({ previewUrl, downloadUrl, title = "CV" }: CvPreviewProps) {
  const [open, setOpen] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  usePageScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let currentObjectUrl: string | null = null;
    returnFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const dialog = dialogRef.current;
    dialog?.showModal();
    closeRef.current?.focus();

    void fetch(previewUrl, { mode: "cors", credentials: "omit", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`The server returned ${response.status}.`);
        const blob = await response.blob();
        if (blob.size === 0) throw new Error("The file was empty.");
        if (blob.type && blob.type !== "application/pdf" && !blob.type.startsWith("application/octet-stream")) {
          throw new Error("This file is not a PDF document.");
        }
        currentObjectUrl = URL.createObjectURL(blob);
        setObjectUrl(currentObjectUrl);
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "The document could not be opened.");
        setLoading(false);
      });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = document.getElementById("cv-preview-dialog");
      const focusable = dialog?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], iframe[tabindex="0"], [tabindex]:not([tabindex="-1"])',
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
    document.addEventListener("keydown", onKeyDown);
    return () => {
      controller.abort();
      document.removeEventListener("keydown", onKeyDown);
      dialog?.close();
      if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
      returnFocusRef.current?.focus();
    };
  }, [open, previewUrl]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setLoading(true);
          setError(null);
          setObjectUrl(null);
          setOpen(true);
        }}
        className="btn btn-secondary justify-center"
      >
        <FileText aria-hidden="true" className="size-4" />
        Preview {title}
      </button>
      {open && (
        <dialog
          ref={dialogRef}
          aria-labelledby="cv-preview-heading"
          className="fixed inset-0 m-0 grid h-dvh max-h-none w-screen max-w-none place-items-center overscroll-none border-0 bg-black/65 p-3 text-foreground backdrop:bg-black/50 sm:p-6"
          onCancel={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            id="cv-preview-dialog"
            aria-labelledby="cv-preview-heading"
            className="flex max-h-[min(92dvh,58rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            <header className="flex min-h-16 items-center justify-between gap-4 border-b border-border px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <FileText aria-hidden="true" className="size-5 shrink-0 text-accent" />
                <h2 id="cv-preview-heading" className="truncate font-serif text-lg font-semibold">{title} preview</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label={`Close ${title} preview`}
                className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </header>
            <div className="relative min-h-0 flex-1 bg-muted/40">
              {loading && (
                <div role="status" aria-live="polite" className="absolute inset-0 z-10 grid place-items-center bg-card/90 text-sm text-muted-foreground">
                  <span className="flex items-center gap-2"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" />Loading {title}…</span>
                </div>
              )}
              {error ? (
                <div role="alert" className="grid min-h-72 place-items-center px-6 py-10 text-center">
                  <div className="max-w-md">
                    <h3 className="font-serif text-xl font-semibold">Preview unavailable</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{error} Check your connection or open the file directly.</p>
                  </div>
                </div>
              ) : objectUrl && (
                <iframe
                  src={objectUrl}
                  title={`${title} PDF preview`}
                  className="h-[min(72dvh,48rem)] min-h-72 w-full border-0"
                  onLoad={() => setLoading(false)}
                  onError={() => {
                    setError("This browser could not display the PDF.");
                    setLoading(false);
                  }}
                />
              )}
            </div>
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border p-3 sm:px-6">
              <a href={downloadUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                <ExternalLink aria-hidden="true" className="size-4" />
                Open {title}
              </a>
              <a href={downloadUrl} target="_blank" rel="noopener noreferrer" download className="btn btn-primary">
                <Download aria-hidden="true" className="size-4" />
                Download {title}
              </a>
            </footer>
          </section>
        </dialog>
      )}
    </>
  );
}
