import { FileText, FolderLock, ImagePlus, LoaderCircle, RefreshCw, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { createImageVariants } from "../../services/imageVariants";
import { listPrivateFiles, removePrivateFile, uploadPrivateFile, type PrivateFileItem } from "../../services/privateFiles";
import { validateMediaFile } from "../../services/mediaUpload";

export function SecretFilesPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<PrivateFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [replaceFileId, setReplaceFileId] = useState<string | undefined>();
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh(): Promise<void> {
    setError("");
    try {
      setFiles(await listPrivateFiles());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load private files.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void listPrivateFiles().then((result) => {
      if (active) setFiles(result);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load private files.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function onChooseFile(file: File | undefined): Promise<void> {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const isPdf = /\.pdf$/i.test(file.name);
      await validateMediaFile(file, isPdf ? "resume" : "hero");
      const variants = isPdf ? undefined : await createImageVariants(file);
      const result = await uploadPrivateFile(file, variants?.thumbnail, replaceFileId);
      setFiles((current) => [result.file, ...current.filter((item) => item.id !== result.file.id)]);
      setNotice(`${file.name} ${result.updated ? "updated" : "uploaded"}.${result.cleanupPending ? " Old storage could not be fully cleared yet; refreshing the collection will retry cleanup." : ""}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload this file.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
      setReplaceFileId(undefined);
      setBusy(false);
    }
  }

  async function onRemove(file: PrivateFileItem): Promise<void> {
    setRemoving(true);
    setError("");
    try {
      await removePrivateFile(file.id);
      setFiles((current) => current.filter((item) => item.id !== file.id));
      setConfirmRemoveId(null);
      setNotice(`${file.filename} removed.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove this private file.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section className="panel overflow-hidden" aria-labelledby="secret-editor-heading">
      <div className="border-b border-border px-5 py-4 sm:px-6">
        <h2 id="secret-editor-heading" className="font-serif text-xl font-semibold">Secret files</h2>
        <p className="mt-1 text-sm text-muted-foreground">Private files are only available to verified administrators.</p>
      </div>
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-background/50 p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"><FolderLock aria-hidden="true" className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Add a private file</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">JPEG, PNG, WebP, or AVIF up to 5 MiB; PDF up to 10 MiB. Image previews are compressed before upload.</p>
          </div>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,application/pdf,.pdf" className="sr-only" tabIndex={-1} disabled={busy} onChange={(event) => { void onChooseFile(event.currentTarget.files?.[0]); }} />
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => { setReplaceFileId(undefined); inputRef.current?.click(); }}>
            {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Upload aria-hidden="true" className="size-4" />}
            {busy ? "Uploading…" : "Choose file"}
          </button>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{notice}</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-serif text-lg font-semibold">Collection <span className="font-sans text-sm font-normal text-muted-foreground">({files.length})</span></h3>
          <button type="button" className="btn btn-secondary btn-sm" disabled={loading || busy || removing} onClick={() => { void refresh(); }}>Refresh</button>
        </div>
        {loading ? (
          <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Loading private files…</div>
        ) : files.length === 0 ? (
          <div className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 text-center text-sm text-muted-foreground">
            <ImagePlus aria-hidden="true" className="size-5" />
            <p className="mt-2">No private files have been uploaded.</p>
          </div>
        ) : (
          <ul aria-label="Private files" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {files.map((file) => (
              <li key={file.id} className="overflow-hidden rounded-xl border border-border bg-background">
                <div className="grid aspect-[4/3] place-items-center overflow-hidden bg-muted">
                  {file.thumbnailUrl ? <img src={file.thumbnailUrl} alt={`Preview of ${file.filename}`} loading="lazy" className="h-full w-full object-contain" /> : <FileText aria-hidden="true" className="size-8 text-muted-foreground" />}
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-medium" title={file.filename}>{file.filename}</p>
                  <button type="button" className="btn btn-secondary mt-3 w-full" disabled={busy || removing} onClick={() => { setReplaceFileId(file.id); inputRef.current?.click(); }}>
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Replace file
                  </button>
                  {confirmRemoveId === file.id ? (
                    <div className="mt-2 rounded-lg border border-border p-2" aria-label={`Confirm removal of ${file.filename}`}>
                      <p className="text-xs text-muted-foreground">Remove this file and its private storage objects?</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" className="btn btn-secondary btn-sm flex-1" disabled={removing} onClick={() => setConfirmRemoveId(null)}>Cancel</button>
                        <button type="button" className="btn btn-primary btn-sm flex-1" disabled={removing} onClick={() => { void onRemove(file); }}>
                          {removing ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Trash2 aria-hidden="true" className="size-4" />}
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="mt-1 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" disabled={busy || removing} onClick={() => setConfirmRemoveId(file.id)}>
                      <Trash2 aria-hidden="true" className="size-4" /> Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
