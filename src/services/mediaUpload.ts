import {
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTaskSnapshot,
} from "firebase/storage";

import { getFirebaseStorage } from "../config/firebaseStorage";
import { createAppError, toAppError } from "../utils/firebaseErrors";

export type MediaUploadCategory = "profile" | "passport" | "resume" | "hero";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_RESUME_BYTES = 20 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export function validateMediaFile(
  file: Pick<File, "type" | "size">,
  category: MediaUploadCategory,
): void {
  const valid = category === "resume"
    ? file.type === "application/pdf" && file.size <= MAX_RESUME_BYTES
    : IMAGE_TYPES.has(file.type) && file.size <= MAX_IMAGE_BYTES;

  if (!valid) {
    const message = category === "resume"
      ? "Choose a PDF file up to 20 MB."
      : "Choose a JPEG, PNG, WebP, or AVIF image up to 10 MB.";
    throw createAppError("invalid-input", message);
  }
}

function safeFileName(file: File): string {
  const extension = file.name.includes(".") ? file.name.split(".").pop() : undefined;
  const suffix = extension?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
  return `${crypto.randomUUID()}${suffix ? `.${suffix}` : ""}`;
}

/** Uploads a locally selected portfolio file and returns its public download URL. */
export function uploadMediaFile(
  file: File,
  category: MediaUploadCategory,
  onProgress?: (progress: number) => void,
): Promise<string> {
  validateMediaFile(file, category);

  const folder = category === "hero" ? "images" : category;
  const storage = getFirebaseStorage();
  const task = uploadBytesResumable(
    ref(storage, `${folder}/${safeFileName(file)}`),
    file,
    {
      contentType: file.type,
      ...(category === "resume" || category === "passport" || category === "profile"
        ? { contentDisposition: "attachment" }
        : {}),
    },
  );

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot: UploadTaskSnapshot) => {
        onProgress?.(snapshot.bytesTransferred / snapshot.totalBytes);
      },
      (error: Error) => reject(toAppError(error)),
      () => {
        void getDownloadURL(task.snapshot.ref).then(resolve, (error: unknown) => {
          reject(toAppError(error));
        });
      },
    );
  });
}
