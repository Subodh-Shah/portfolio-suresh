import { ImagePlus, LoaderCircle, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { uploadMediaFile, validateMediaFile } from "../../services/mediaUpload";
import { createImageVariants } from "../../services/imageVariants";
import { isAppError } from "../../utils/firebaseErrors";
import { appLog } from "../../utils/appLog";
import { mediaUrl } from "../../utils/media";
import { useAdminToast } from "./Toast";

type MediaCategory = "profile" | "passport" | "resume" | "hero";

export interface UploadedVariants {
  thumbnailKey: string;
  displayKey: string;
}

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
  onUploaded: (url: string, variants?: UploadedVariants) => void;
  onClear?: () => void;
  onUploadingChange?: (busy: boolean) => void;
  onPreviewChange?: (previewUrl: string | null) => void;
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
  onPreviewChange,
}: MediaUploadFieldProps) {
  const toast = useAdminToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [uploadComplete, setUploadComplete] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const resolved = mediaUrl(value);
  const imageUrl = localPreviewUrl ?? resolved;
  const fieldMessage = [fieldError, uploadError]
    .filter((message): message is string => message !== undefined && message !== null && message !== "")
    .join(" ");
  const fileGuidance = category === "resume"
    ? "PDF only · maximum 10 MiB per file."
    : "Images only (JPEG, PNG, WebP, or AVIF) · maximum 5 MiB per file.";

  useEffect(() => {
    if (localPreviewUrl === null || onPreviewChange !== undefined) return;
    return () => URL.revokeObjectURL(localPreviewUrl);
  }, [localPreviewUrl, onPreviewChange]);

  function selectFile(file: File | undefined): void {
    if (file === undefined) return;
    const previewUrl = URL.createObjectURL(file);
    setSelectedFileName(file.name);
    setUploadComplete(false);
    setLocalPreviewUrl(previewUrl);
    onPreviewChange?.(previewUrl);
    void handleChange(file);
  }

  function clearFile(): void {
    if (inputRef.current !== null) inputRef.current.value = "";
    setSelectedFileName(null);
    setUploadComplete(false);
    setLocalPreviewUrl(null);
    setUploadError(null);
    onPreviewChange?.(null);
    onClear?.();
  }

  async function handleChange(file: File | undefined): Promise<void> {
    if (file === undefined) return;
    setUploadError(null);
    setProgress(0);
    setBusy(true);
    onUploadingChange?.(true);
    try {
      let variants: Awaited<ReturnType<typeof createImageVariants>> | null = null;
      if (category !== "resume") {
        await validateMediaFile(file, category);
        try {
          variants = await createImageVariants(file);
        } catch {
          throw new Error("Could not generate WebP display copies. Try another image or browser.");
        }
      }
      const url = await uploadMediaFile(
        file,
        category,
        (value) => setProgress(Math.round(value * 100)),
      );
      if (variants === null) onUploaded(url);
      else {
        const thumbnailKey = await uploadMediaFile(variants.thumbnail, category);
        const displayKey = await uploadMediaFile(variants.display, category);
        onUploaded(url, { thumbnailKey, displayKey });
      }
      setUploadComplete(true);
    } catch (cause) {
      appLog("error", "upload", "upload-failed");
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
            {imageUrl !== null ? (
              <img src={imageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus aria-hidden="true" className="size-5 text-muted-foreground" />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <label id={`${id}-label`} htmlFor={id} className="block text-sm font-medium text-foreground">
            {label}
          </label>
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={accept}
            disabled={busy || disabled}
            className="sr-only"
            tabIndex={-1}
            aria-invalid={fieldMessage !== "" || undefined}
            aria-describedby={`${id}-hint${fieldMessage !== "" ? ` ${id}-error` : ""}`}
            onChange={(event) => selectFile(event.currentTarget.files?.[0])}
          />
          <div className="mt-3 flex min-w-0 flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-label={`Choose ${label.toLowerCase()}`}
              disabled={busy || disabled}
              onClick={() => {
                if (inputRef.current === null) return;
                inputRef.current.value = "";
                inputRef.current.click();
              }}
            >
              Browse…
            </button>
            <span id={`${id}-selection`} role="status" aria-live="polite" className="min-w-0 truncate text-xs text-muted-foreground">
              {selectedFileName === null
                ? value.trim() === "" ? "No file selected." : "Current file is attached."
                : `${uploadComplete ? "Uploaded" : "Selected"}: ${selectedFileName}`}
            </span>
          </div>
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
          {!busy && imageUrl !== null && preview === "document" && (
            <a href={imageUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs underline underline-offset-4">
              Preview selected file <Upload aria-hidden="true" className="size-3" />
            </a>
          )}
          {!busy && (resolved !== null || selectedFileName !== null) && onClear !== undefined && (
            <button
              type="button"
              className="mt-2 inline-flex min-h-11 items-center px-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              onClick={clearFile}
            >
              Remove file
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
