import { ImagePlus, LoaderCircle, RotateCcw, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type { SavedSite, SiteContent } from "../../types/site";
import { createId } from "../../utils/ids";
import { mediaUrl } from "../../utils/media";
import { MAX_HERO_IMAGES } from "../../utils/siteContent";
import { validateImages, type FieldErrors } from "../../utils/siteValidation";
import { Alert } from "../components/Alert";
import { EditorHeader } from "../components/EditorHeader";
import { TextField } from "../components/Fields";
import { MediaUploadField } from "../components/MediaUploadField";

interface ImageRow {
  uid: string;
  key: string;
  alt: string;
}

function rowsFromSite(site: SiteContent): ImageRow[] {
  return site.images.map((image) => ({
    uid: createId("image"),
    key: image.key,
    alt: image.alt,
  }));
}

interface ImagesEditorProps {
  site: SiteContent;
  onSaved: (saved: SavedSite) => void;
}

export function ImagesEditor({ site, onSaved }: ImagesEditorProps) {
  const [rows, setRows] = useState<ImageRow[]>(() => rowsFromSite(site));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [activeUploads, setActiveUploads] = useState(0);
  const save = useMutation<SiteContent, SavedSite>(saveSiteContent);
  const busy = save.status === "submitting" || activeUploads > 0;

  const comparableRows = rows
    .map(({ key, alt }) => ({ key: key.trim(), alt: alt.trim() }))
    .filter(({ key, alt }) => key !== "" || alt !== "");
  const dirty = JSON.stringify(comparableRows) !== JSON.stringify(site.images);

  function clearFeedback(): void {
    if (save.status === "error" || save.status === "success") save.reset();
  }

  function updateRow(uid: string, patch: Partial<Pick<ImageRow, "key" | "alt">>): void {
    setRows((current) =>
      current.map((row) => (row.uid === uid ? { ...row, ...patch } : row)),
    );
    if (Object.keys(errors).length > 0) setErrors({});
    clearFeedback();
  }

  function addRow(): void {
    if (rows.length >= MAX_HERO_IMAGES) return;
    setRows((current) => [
      ...current,
      { uid: createId("image"), key: "", alt: "" },
    ]);
    setErrors({});
    clearFeedback();
  }

  function removeRow(uid: string): void {
    setRows((current) => current.filter((row) => row.uid !== uid));
    setErrors({});
    clearFeedback();
  }

  function handleReset(): void {
    setRows(rowsFromSite(site));
    setErrors({});
    save.reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;

    const nextErrors = validateImages(
      rows.map(({ key, alt }) => ({ key, alt })),
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const nextImages = comparableRows;
    const result = await save.execute({ ...site, images: nextImages });
    if (result.ok) {
      onSaved(result.data);
      setRows(rowsFromSite(result.data.site));
    }
  }

  return (
    <section aria-labelledby="images-editor-heading" className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <EditorHeader
          id="images-editor-heading"
          title="Work and portfolio photos"
          description="Upload or replace photos shown in the public portfolio. The profile photo is managed separately under Profile and contact."
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm shrink-0"
          onClick={addRow}
          disabled={busy || rows.length >= MAX_HERO_IMAGES}
        >
          <ImagePlus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Add image
        </button>
      </div>

      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        noValidate
        className="mt-6 space-y-5"
      >
        {save.error !== null && <Alert tone="error">{save.error.message}</Alert>}
        {save.status === "success" && (
          <Alert tone="success" onDismiss={save.reset}>
            Hero images saved. The public site shows these changes on its next
            load.
          </Alert>
        )}

        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
            No photos yet. Add up to {MAX_HERO_IMAGES} images to build the
            portrait stack.
          </p>
        ) : (
          <ol role="list" className="space-y-4">
            {rows.map((row, index) => {
              const previewUrl = mediaUrl(row.key);
              const keyError = errors[`image-${index}-key`];
              const altError = errors[`image-${index}-alt`];
              const imageNumber = index + 1;

              return (
                <li
                  key={row.uid}
                  className="rounded-2xl border border-border p-4 sm:p-5"
                >
                  <div className="grid gap-4 md:grid-cols-[6.5rem_minmax(0,1fr)]">
                    <div className="relative aspect-[3/4] w-24 overflow-hidden rounded-xl border border-border bg-muted md:w-full">
                      {previewUrl !== null ? (
                        <img
                          src={previewUrl}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-muted-foreground">
                          <ImagePlus
                            aria-hidden="true"
                            className="size-5"
                            strokeWidth={1.5}
                          />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <p className="text-sm font-medium">
                          Image {imageNumber}
                          {index === 0 && (
                            <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-xs font-normal text-muted-foreground">
                              front card
                            </span>
                          )}
                        </p>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => removeRow(row.uid)}
                          disabled={busy}
                        >
                          <Trash2
                            aria-hidden="true"
                            className="size-3.5"
                            strokeWidth={1.75}
                          />
                          Remove
                          <span className="sr-only"> image {imageNumber}</span>
                        </button>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <MediaUploadField
                            id={`image-${row.uid}-upload`}
                            label="Choose image file"
                            category="hero"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            value={row.key}
                            disabled={save.status === "submitting"}
                            onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
                            onUploaded={(value) => updateRow(row.uid, { key: value })}
                          />
                          {keyError && <p className="mt-2 text-xs text-destructive" role="alert">{keyError}</p>}
                        </div>
                        <TextField
                          id={`image-${row.uid}-alt`}
                          label="Alt text"
                          required
                          value={row.alt}
                          error={altError}
                          disabled={busy}
                          placeholder="Suresh speaking at a meetup"
                          hint="Describe the photo for screen readers."
                          onChange={(value) => updateRow(row.uid, { alt: value })}
                        />
                      </div>

                      {row.key.trim() !== "" && previewUrl === null && (
                        <p className="field-hint mt-3">
                          Relative B2 keys need VITE_MEDIA_BASE_URL to resolve.
                          Until it is set, this image is hidden on the public
                          site.
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
                strokeWidth={1.75}
              />
            )}
            {busy ? "Saving…" : "Save images"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleReset}
            disabled={busy || !dirty}
          >
            <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Reset changes
          </button>
          {dirty && !busy && (
            <span role="status" className="text-xs text-muted-foreground">
              Unsaved changes
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
