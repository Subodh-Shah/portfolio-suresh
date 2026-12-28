import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { PublicImage } from "../../components/PublicImage";
import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type { MediaFile, SavedSite, SiteContent } from "../../types/site";
import { mediaUrl } from "../../utils/media";
import { AdminDialog } from "../components/AdminDialog";
import { EditorHeader } from "../components/EditorHeader";
import { TextField } from "../components/Fields";
import { MediaUploadField } from "../components/MediaUploadField";
import { useAdminToast } from "../components/Toast";

type FileType = MediaFile["type"];
const labels: Record<FileType, string> = {
  "work-photo": "Work photo",
  "passport-photo": "Passport-size photo",
  document: "Document",
};
const imageAccept = "image/jpeg,image/png,image/webp,image/avif";
interface Row { id: string; file: MediaFile }
const rowsFrom = (site: SiteContent): Row[] => site.files.map(file => ({ id: crypto.randomUUID(), file }));

export function ImagesEditor({ site, onSaved }: { site: SiteContent; onSaved: (saved: SavedSite) => void }) {
  const [rows, setRows] = useState<Row[]>(() => rowsFrom(site));
  const [draft, setDraft] = useState<MediaFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const toast = useAdminToast();
  const save = useMutation<SiteContent, SavedSite>(saveSiteContent);
  const busy = uploading || save.status === "submitting";
  const dirty = JSON.stringify(rows.map(row => row.file)) !== JSON.stringify(site.files);

  function move(index: number, delta: number) {
    setRows(current => {
      const next = [...current];
      const item = next[index];
      const other = next[index + delta];
      if (!item || !other) return current;
      next[index] = other;
      next[index + delta] = item;
      return next;
    });
  }

  function add() {
    if (!draft || !draft.originalKey || uploading) return;
    if (draft.type === "document" ? !draft.title?.trim() : !draft.alt?.trim()) {
      setError(draft.type === "document" ? "Enter a document title." : "Enter photo alt text.");
      return;
    }
    setRows(current => [...current, { id: crypto.randomUUID(), file: {
      ...draft, title: draft.title?.trim(), alt: draft.alt?.trim(),
    } }]);
    setDraft(null);
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const result = await save.execute({ ...site, files: rows.map(row => row.file) });
    if (result.ok) {
      onSaved(result.data);
      setRows(rowsFrom(result.data.site));
      toast.show("success", "Photo library saved.");
    } else toast.show("error", result.error.message);
  }

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="library-heading">
      <EditorHeader id="library-heading" title="Photo library" description="Manage work photos, passport-size photos and public documents." />
      <form onSubmit={event => void submit(event)} className="mt-6 space-y-4">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setDraft({ type: "work-photo", originalKey: "" }); setError(""); }}>
          <ImagePlus aria-hidden="true" className="size-4" /> Add to library
        </button>
        {rows.length === 0 && <p className="field-hint">No files have been added.</p>}
        <ul className="space-y-3">
          {rows.map(({ id, file }, index) => (
            <li key={id} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center gap-3">
                {file.type !== "document" && <PublicImage src={mediaUrl(file.thumbnailKey ?? file.originalKey) ?? undefined} fallbackSrc={mediaUrl(file.originalKey) ?? undefined} alt="" loading="lazy" decoding="async" className="size-14 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">{labels[file.type]}</p>
                  <p className="break-words font-medium">{file.title || file.alt}</p>
                </div>
                <button type="button" aria-label="Move up" className="btn btn-secondary size-11 p-0" disabled={busy || index === 0} onClick={() => move(index, -1)}><ArrowUp className="size-4" /></button>
                <button type="button" aria-label="Move down" className="btn btn-secondary size-11 p-0" disabled={busy || index === rows.length - 1} onClick={() => move(index, 1)}><ArrowDown className="size-4" /></button>
                <button type="button" aria-label="Remove file" className="btn btn-secondary size-11 p-0" disabled={busy} onClick={() => setRows(current => current.filter(row => row.id !== id))}><Trash2 className="size-4" /></button>
              </div>
              <label className="field-label mt-3">Type
                <select className="field-input mt-1" value={file.type} disabled={busy || file.type === "document"} onChange={event => {
                  const type = event.target.value as FileType;
                  if (type !== "document") setRows(current => current.map(row => row.id === id ? { ...row, file: { ...row.file, type } } : row));
                }}>
                  {file.type === "document" ? <option value="document">Document</option> : <>
                    <option value="work-photo">Work photo</option><option value="passport-photo">Passport-size photo</option>
                  </>}
                </select>
              </label>
              <TextField id={`file-${id}`} label={file.type === "document" ? "Title" : "Alt text"} value={file.type === "document" ? file.title ?? "" : file.alt ?? ""} onChange={value => setRows(current => current.map(row => row.id === id ? { ...row, file: { ...row.file, [file.type === "document" ? "title" : "alt"]: value } } : row))} />
            </li>
          ))}
        </ul>
        <div className="flex gap-3">
          <button type="submit" className="btn btn-primary" disabled={busy || !dirty}>Save library</button>
          <button type="button" className="btn btn-secondary" disabled={busy || !dirty} onClick={() => setRows(rowsFrom(site))}>Reset</button>
        </div>
      </form>
      {draft && <AdminDialog open title="Add to photo library" closeDisabled={uploading} onClose={() => { if (!uploading) setDraft(null); }}>
        <div className="space-y-4">
          <label className="field-label">File type
            <select className="field-input mt-1" value={draft.type} disabled={uploading} onChange={event => setDraft({ type: event.target.value as FileType, originalKey: "" })}>
              {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <MediaUploadField key={draft.type} id="library-upload" label="File" category={draft.type === "document" ? "resume" : "hero"} accept={draft.type === "document" ? "application/pdf" : imageAccept}
            preview={draft.type === "document" ? "document" : "image"} value={draft.originalKey} onUploadingChange={setUploading}
            onClear={() => setDraft(current => current && { ...current, originalKey: "" })}
            onUploaded={(originalKey, variants) => setDraft(current => current && { ...current, originalKey, ...variants, contentType: current.type === "document" ? "application/pdf" : undefined })} />
          <TextField id="library-description" label={draft.type === "document" ? "Document title" : "Photo alt text"} value={draft.type === "document" ? draft.title ?? "" : draft.alt ?? ""} onChange={value => setDraft(current => current && { ...current, [current.type === "document" ? "title" : "alt"]: value })} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-3">
            <button type="button" className="btn btn-primary" disabled={uploading || !draft.originalKey} onClick={add}>Add to library</button>
            <button type="button" className="btn btn-secondary" disabled={uploading} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      </AdminDialog>}
    </section>
  );
}
