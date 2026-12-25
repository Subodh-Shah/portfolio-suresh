import { getFirebaseAuth } from "../config/firebaseAuth";
import { createAppError, toAppError } from "../utils/firebaseErrors";
import type { MediaUploadCategory } from "./mediaFilePolicy";
import { validateMediaFile } from "./mediaFilePolicy";

export { validateMediaFile } from "./mediaFilePolicy";
export type { MediaUploadCategory } from "./mediaFilePolicy";

interface UploadResponse {
  key: string;
  contentType: string;
}

/** Authenticated upload through the Worker; server verifies bytes before writing to B2. */
export function uploadMediaFile(
  file: File,
  category: MediaUploadCategory,
  onProgress?: (progress: number) => void,
): Promise<string> {
  return (async () => {
    const contentType = await validateMediaFile(file, category);
    const user = getFirebaseAuth().currentUser;
    if (user === null) {
      throw createAppError("unauthenticated", "Sign in before uploading a file.");
    }

    const token = await user.getIdToken();
    onProgress?.(0.05);
    const response = await fetch("/api/media/upload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
        "X-Media-Category": category,
      },
      body: file,
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { code?: string; error?: string };
      const storageFull = response.status === 507 || body.code === "storage-full";
      const functionMissing = response.status === 404 || response.status === 405;
      const localViteServer = window.location.hostname === "localhost" && window.location.port === "5173";
      const code = functionMissing
        ? "unavailable"
        : response.status === 401
        ? "unauthenticated"
        : response.status === 403
          ? "permission-denied"
          : response.status === 429
            ? "quota"
          : storageFull
            ? "quota"
            : response.status < 500
              ? "invalid-input"
              : "unavailable";
      throw createAppError(
        code,
        body.error ?? (functionMissing
          ? localViteServer
            ? "Uploads need the local Cloudflare Worker. Stop the Vite server, run `npm run worker:dev`, then open http://localhost:8787/admin."
            : "The upload endpoint is not available on this deployment. Deploy the Cloudflare Worker from the project repository, then try again."
          : storageFull
            ? "Backblaze storage is full. Free storage or adjust the account cap, then try again."
            : "Could not upload this file."),
      );
    }

    const uploaded = await response.json() as UploadResponse;
    onProgress?.(1);
    return uploaded.key;
  })().catch((error: unknown) => {
    if (error instanceof Error && "code" in error) throw error;
    throw toAppError(error);
  });
}
