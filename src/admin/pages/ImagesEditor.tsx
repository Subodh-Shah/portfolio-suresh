import { ArrowDown, ArrowUp, ImagePlus, LoaderCircle, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type { SavedSite, SiteContent } from "../../types/site";
import { createId } from "../../utils/ids";
import { mediaUrl } from "../../utils/media";
import { LIMITS, MIN_LIMITS } from "../../utils/siteValidation";
import { normalizeImageRows, validateImages, type FieldErrors } from "../../utils/siteValidation";
import { AdminDialog } from "../components/AdminDialog";
import { EditorHeader } from "../components/EditorHeader";
import { TextField } from "../components/Fields";
import { focusFirstInvalidField } from "../components/formFeedback";
import { MediaUploadField } from "../components/MediaUploadField";
import { useAdminToast } from "../components/Toast";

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
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});
  const localPreviewUrls = useRef(new Map<string, string>());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [draft, setDraft] = useState<ImageRow | null>(null);
  const [draftErrors, setDraftErrors] = useState<FieldErrors>({});
  const [activeUploads, setActiveUploads] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useAdminToast();
  const save = useMutation<SiteContent, SavedSite>(saveSiteContent);
  const busy = save.status === "submitting" || activeUploads > 0;

  useEffect(() => () => {
    for (const url of localPreviewUrls.current.values()) URL.revokeObjectURL(url);
    localPreviewUrls.current.clear();
  }, []);

  const comparableRows = rows
    .map(({ key, alt }) => ({ key: key.trim(), alt: alt.trim() }))
    .filter(({ key, alt }) => key !== "" || alt !== "");
  const dirty = JSON.stringify(comparableRows) !== JSON.stringify(site.images);

  function clearFeedback(): void {
    if (save.status === "error" || save.status === "success") save.reset();
  }

  function setLocalPreview(uid: string, url: string | null): void {
    const previous = localPreviewUrls.current.get(uid);
    if (previous !== undefined && previous !== url) URL.revokeObjectURL(previous);
    if (url === null) localPreviewUrls.current.delete(uid);
    else localPreviewUrls.current.set(uid, url);
    setLocalPreviews((current) => {
      const next = { ...current };
      if (url === null) delete next[uid];
      else next[uid] = url;
      return next;
    });
  }

  function clearLocalPreviews(): void {
    for (const url of localPreviewUrls.current.values()) URL.revokeObjectURL(url);
    localPreviewUrls.current.clear();
    setLocalPreviews({});
  }

  function updateRow(uid: string, patch: Partial<Pick<ImageRow, "key" | "alt">>): void {
    setRows((current) =>
      current.map((row) => (row.uid === uid ? { ...row, ...patch } : row)),
    );
    const rowIndex = rows.findIndex((row) => row.uid === uid);
    if (rowIndex >= 0) {
      setErrors((current) => {
        const next = { ...current };
        if (patch.key !== undefined) delete next[`image-${rowIndex}-key`];
        if (patch.alt !== undefined) delete next[`image-${rowIndex}-alt`];
        delete next.images;
        return next;
      });
    }
    clearFeedback();
  }

  function openAddDialog(): void {
    setDraft({ uid: createId("image"), key: "", alt: "" });
    setDraftErrors({});
    clearFeedback();
  }

  function closeAddDialog(): void {
    if (activeUploads > 0) return;
    if (draft !== null) setLocalPreview(draft.uid, null);
    setDraft(null);
    setDraftErrors({});
  }

  function updateDraft(patch: Partial<Pick<ImageRow, "key" | "alt">>): void {
    setDraft((current) => current === null ? null : { ...current, ...patch });
    setDraftErrors((current) => {
      const next = { ...current };
      if (patch.key !== undefined) delete next.key;
      if (patch.alt !== undefined) delete next.alt;
      return next;
    });
  }

  function addDraftToList(): void {
    if (draft === null || activeUploads > 0) return;
    const validation = validateImages([{ key: draft.key, alt: draft.alt }]);
    const nextErrors: FieldErrors = {};
    if (draft.key.trim() === "") nextErrors.key = "Choose an image file.";
    else if (validation["image-0-key"] !== undefined) nextErrors.key = validation["image-0-key"];
    if (draft.alt.trim() === "") nextErrors.alt = "Alt text is required.";
    else if (validation["image-0-alt"] !== undefined) nextErrors.alt = validation["image-0-alt"];
    if (Object.keys(nextErrors).length > 0) {
      setDraftErrors(nextErrors);
      return;
    }

    setRows((current) => [...current, { ...draft, key: draft.key.trim(), alt: draft.alt.trim() }]);
    setErrors({});
    setDraft(null);
    setDraftErrors({});
    toast.show("info", "Photo added to your draft. Save photos to publish it.");
  }

  function removeRow(uid: string): void {
    setLocalPreview(uid, null);
    setRows((current) => current.filter((row) => row.uid !== uid));
    setErrors({});
    clearFeedback();
  }

  function moveRow(uid: string, direction: -1 | 1): void {
    if (busy) return;
    setRows((current) => {
      const index = current.findIndex((row) => row.uid === uid);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      const row = next[index];
      const neighbor = next[target];
      if (row === undefined || neighbor === undefined) return current;
      next[index] = neighbor;
      next[target] = row;
      return next;
    });
    setErrors({});
    clearFeedback();
  }

  function handleReset(): void {
    setRows(rowsFromSite(site));
    clearLocalPreviews();
    setErrors({});
    save.reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;

    const normalizedRows = normalizeImageRows(rows.map(({ key, alt }) => ({ key, alt })));
    const nextErrors = validateImages(normalizedRows);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField(formRef.current);
      return;
    }

    const nextImages = normalizedRows.filter(({ key, alt }) => key !== "" || alt !== "");
    const payloadRowIndexes = normalizedRows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.key !== "" || row.alt !== "")
      .map(({ index }) => index);
    const result = await save.execute({ ...site, images: nextImages });
    if (result.ok) {
      onSaved(result.data);
      setRows(rowsFromSite(result.data.site));
      clearLocalPreviews();
      toast.show("success", "Photos saved and published.");
    } else {
      const mappedErrors: FieldErrors = {};
      for (const [key, message] of Object.entries(result.error.fieldErrors ?? {})) {
        if (key === "images") {
          mappedErrors.images = message;
          continue;
        }
        const match = /^image-(\d+)-(key|alt)$/.exec(key);
        const rowIndex = match === null ? undefined : payloadRowIndexes[Number(match[1])];
        if (match !== null && rowIndex !== undefined) {
          mappedErrors[`image-${rowIndex}-${match[2]}`] = message;
        }
      }
      if (Object.keys(mappedErrors).length > 0) {
        setErrors(mappedErrors);
        focusFirstInvalidField(formRef.current);
      }
      toast.show("error", result.error.message);
    }
  }

  return (
    <section aria-labelledby="images-editor-heading" className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <EditorHeader
          id="images-editor-heading"
          title="Photos"
          description="Reorder work photos with the arrows. The first five appear on Home after saving. Manage portrait and passport-size photos under Profile."
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm shrink-0"
          onClick={openAddDialog}
          title="Add a work photo"
          disabled={busy}
        >
          <ImagePlus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Add image
        </button>
      </div>

      <form
        ref={formRef}
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        noValidate
        className="mt-6 space-y-5"
      >
        {errors.images !== undefined && (
          <p className="rounded-lg border border-red-600/20 bg-red-600/5 px-3.5 py-3 text-sm text-red-700 dark:border-red-400/30 dark:text-red-300" role="alert">
            {errors.images}
          </p>
        )}

        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
            No work photos yet. Add images to the public Photos section when you are ready.
          </p>
        ) : (
          <ol role="list" className="space-y-4">
            {rows.map((row, index) => {
              const previewUrl = localPreviews[row.uid] ?? mediaUrl(row.key);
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
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-medium">
                          Image {imageNumber}
                          {index < 5 && (
                            <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-xs font-normal text-muted-foreground">
                              Home preview
                            </span>
                          )}
                        </p>
                        <div className="flex items-center gap-1">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveRow(row.uid, -1)} disabled={busy || index === 0} aria-label={`Move image ${imageNumber} up`}>
                            <ArrowUp aria-hidden="true" className="size-4" />
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveRow(row.uid, 1)} disabled={busy || index === rows.length - 1} aria-label={`Move image ${imageNumber} down`}>
                            <ArrowDown aria-hidden="true" className="size-4" />
                          </button>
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
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <MediaUploadField
                            id={`image-${row.uid}-upload`}
                            label="Choose image file"
                            category="hero"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            value={row.key}
                            fieldError={keyError}
                            disabled={save.status === "submitting"}
                            onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
                            onPreviewChange={(url) => setLocalPreview(row.uid, url)}
                            onUploaded={(value) => {
                              updateRow(row.uid, { key: value });
                            }}
                          />
                        </div>
                        <TextField
                          id={`image-${row.uid}-alt`}
                          label="Alt text"
                          required
                          minLength={MIN_LIMITS.imageAlt}
                          maxLength={LIMITS.imageAlt}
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
                          Upload the photo, then save this section to publish it.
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
            {busy ? "Saving…" : "Save photos"}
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
      <AdminDialog
        open={draft !== null}
        title="Add a work photo"
        description="Choose the image and add alt text. It will join the draft list; save photos to publish it."
        closeDisabled={activeUploads > 0}
        onClose={closeAddDialog}
      >
        {draft !== null && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addDraftToList();
            }}
            noValidate
            className="space-y-5"
          >
            <MediaUploadField
              id="new-image-upload"
              label="Choose image file"
              category="hero"
              accept="image/jpeg,image/png,image/webp,image/avif"
              value={draft.key}
              fieldError={draftErrors.key}
              disabled={save.status === "submitting"}
              onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
              onPreviewChange={(url) => setLocalPreview(draft.uid, url)}
              onUploaded={(value) => updateDraft({ key: value })}
            />
            <TextField
              id="new-image-alt"
              label="Alt text"
              required
              minLength={MIN_LIMITS.imageAlt}
              maxLength={LIMITS.imageAlt}
              value={draft.alt}
              error={draftErrors.alt}
              disabled={busy}
              placeholder="Suresh speaking at a meetup"
              hint="Describe the photo for screen readers."
              onChange={(value) => updateDraft({ alt: value })}
            />
            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
              <button type="button" className="btn btn-secondary" onClick={closeAddDialog} disabled={activeUploads > 0}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={activeUploads > 0}>
                Add to photos
              </button>
            </div>
          </form>
        )}
      </AdminDialog>
    </section>
  );
}
