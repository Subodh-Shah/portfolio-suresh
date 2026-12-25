import { ImagePlus, LoaderCircle, Upload } from "lucide-react";
import { useState } from "react";

import { uploadMediaFile } from "../../services/mediaUpload";
import { isAppError } from "../../utils/firebaseErrors";
import { mediaUrl } from "../../utils/media";
import { useAdminToast } from "./Toast";

type MediaCategory = "profile" | "passport" | "resume" | "hero";

interface MediaUploadFieldProps {
  id: string;
  label: string;
  category: MediaCategory;
  accept: string;
  value: string;
  fieldError?: string;
  preview?: "image" | "document";
  previewShape?: "square" | "passport";
  disabled?: boolean;
  onUploaded: (url: string) => void;
  onClear?: () => void;
  onUploadingChange?: (busy: boolean) => void;
}

export function MediaUploadField({
  id,
  label,
  category,
  accept,
  value,
  fieldError,
  preview = "image",
  previewShape = "square",
  disabled = false,
  onUploaded,
  onClear,
  onUploadingChange,
}: MediaUploadFieldProps) {
  const toast = useAdminToast();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const resolved = mediaUrl(value);
  const fieldMessage = [fieldError, uploadError]
    .filter((message): message is string => message !== undefined && message !== null && message !== "")
    .join(" ");
  const fileGuidance = category === "resume"
    ? "PDF only · maximum 10 MiB per file."
    : "Images only (JPEG, PNG, WebP, or AVIF) · maximum 5 MiB per file.";

  async function handleChange(file: File | undefined): Promise<void> {
    if (file === undefined) return;
    setUploadError(null);
    setProgress(0);
    setBusy(true);
    onUploadingChange?.(true);
    try {
      const url = await uploadMediaFile(
        file,
        category,
        (value) => setProgress(Math.round(value * 100)),
      );
      onUploaded(url);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Upload failed. Please try again.";
      setUploadError(message);
      if (isAppError(cause) && (cause.code === "quota" || cause.code === "unavailable")) {
        toast.show("error", message);
      }
    } finally {
      setBusy(false);
      onUploadingChange?.(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-background/50 p-4">
      <div className="flex flex-wrap items-center gap-4">
        {preview === "image" && (
          <div
            className={
              previewShape === "passport"
                ? "grid aspect-[7/9] w-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted"
                : "grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted"
            }
          >
            {resolved !== null ? (
              <img src={resolved} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus aria-hidden="true" className="size-5 text-muted-foreground" />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="block text-sm font-medium text-foreground">
            {label}
          </label>
          <input
            id={id}
            type="file"
            accept={accept}
            disabled={busy || disabled}
            className="mt-3 block w-full max-w-full text-xs text-muted-foreground file:mr-3 file:min-h-11 file:rounded-full file:border file:border-border file:bg-background file:px-4 file:font-medium file:text-foreground hover:file:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-invalid={fieldMessage !== "" || undefined}
            aria-describedby={`${id}-hint${fieldMessage !== "" ? ` ${id}-error` : ""}`}
            onChange={(event) => {
              void handleChange(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
          <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {fileGuidance}
          </p>
          {fieldMessage !== "" && (
            <p id={`${id}-error`} className="mt-1.5 text-xs leading-relaxed text-red-700 dark:text-red-300" role="alert">
              {fieldMessage}
            </p>
          )}
          {busy && (
            <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground" role="status">
              <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
              Uploading… {progress}%
            </p>
          )}
          {!busy && resolved !== null && preview === "document" && (
            <a href={resolved} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs underline underline-offset-4">
              Preview current file <Upload aria-hidden="true" className="size-3" />
            </a>
          )}
          {!busy && resolved !== null && onClear !== undefined && (
            <button
              type="button"
              className="mt-2 inline-flex min-h-11 items-center px-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              onClick={onClear}
            >
              Clear selected file
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
