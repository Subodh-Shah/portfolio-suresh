import { Eye, FileText, LoaderCircle, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { usePageScrollLock } from "../hooks/usePageScrollLock";
import { fetchPrivateFilePreview, type PrivateFileItem } from "../services/privateFiles";

export function PrivateFilePreview({ file }: { file: PrivateFileItem }) {
  const [open, setOpen] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const headingId = useId();
  const isPdf = file.contentType === "application/pdf";

  usePageScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let generatedUrl: string | null = null;
    const dialog = dialogRef.current;
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    closeRef.current?.focus();

    void fetchPrivateFilePreview(file.id, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      generatedUrl = URL.createObjectURL(blob);
      setObjectUrl(generatedUrl);
    }).catch((cause: unknown) => {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "The file could not be opened.");
      setLoading(false);
    });

    return () => {
      controller.abort();
      if (dialog?.open) dialog.close();
      if (generatedUrl) URL.revokeObjectURL(generatedUrl);
      returnFocusRef.current?.focus();
    };
  }, [file.id, open]);

  function showPreview(): void {
    setError("");
    setObjectUrl(null);
    setLoading(true);
    setOpen(true);
  }

  return (
    <>
      <button type="button" className="btn btn-secondary mt-3 w-full" onClick={showPreview}>
        <Eye aria-hidden="true" className="size-4" /> Preview file
      </button>
      {open && (
        <dialog
          ref={dialogRef}
          aria-labelledby={headingId}
          className="fixed inset-0 m-0 grid h-dvh max-h-none w-screen max-w-none place-items-center overscroll-none border-0 bg-black/65 p-3 text-foreground backdrop:bg-black/50 sm:p-6"
          onCancel={(event) => { event.preventDefault(); setOpen(false); }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section className="flex max-h-[min(92dvh,58rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <header className="flex min-h-16 items-center justify-between gap-4 border-b border-border px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                {isPdf ? <FileText aria-hidden="true" className="size-5 shrink-0 text-accent" /> : <Eye aria-hidden="true" className="size-5 shrink-0 text-accent" />}
                <h2 id={headingId} className="truncate font-serif text-lg font-semibold">{file.filename}</h2>
              </div>
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="Close file preview" className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <X aria-hidden="true" className="size-5" />
              </button>
            </header>
            <div className="relative grid min-h-72 flex-1 place-items-center overflow-auto bg-muted/40">
              {loading && <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-card/90 text-sm text-muted-foreground"><span className="flex items-center gap-2"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Loading preview…</span></div>}
              {error ? (
                <p role="alert" className="px-6 py-10 text-center text-sm text-destructive">Preview unavailable: {error}</p>
              ) : objectUrl && isPdf ? (
                <iframe title={`Preview of ${file.filename}`} src={objectUrl} className="h-[min(72dvh,48rem)] min-h-72 w-full border-0" onLoad={() => setLoading(false)} onError={() => { setError("This browser could not display the PDF."); setLoading(false); }} />
              ) : objectUrl ? (
                <img src={objectUrl} alt={`Preview of ${file.filename}`} className="max-h-[min(72dvh,48rem)] max-w-full object-contain" onLoad={() => setLoading(false)} onError={() => { setError("The image could not be displayed."); setLoading(false); }} />
              ) : null}
            </div>
          </section>
        </dialog>
      )}
    </>
  );
}
