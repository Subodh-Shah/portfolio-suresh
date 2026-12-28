import { getFirebaseAuth } from "../config/firebaseAuth";
import { createAppError } from "../utils/firebaseErrors";

export interface PrivateFileItem {
  id: string;
  filename: string;
  contentType: string;
  thumbnailUrl: string | null;
  downloadUrl: string;
}

async function authHeaders(): Promise<HeadersInit> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw createAppError("unauthenticated", "Sign in before accessing private files.");
  return { Authorization: `Bearer ${await user.getIdToken()}` };
}

async function responseError(response: Response, fallback: string): Promise<Error> {
  const body = await response.json().catch(() => ({})) as { error?: string };
  return new Error(body.error ?? fallback);
}

export async function listPrivateFiles(): Promise<PrivateFileItem[]> {
  const response = await fetch("/api/private-files", { headers: await authHeaders(), cache: "no-store" });
  if (!response.ok) throw await responseError(response, "Could not load private files.");
  const body = await response.json() as { files?: PrivateFileItem[] };
  return Array.isArray(body.files) ? body.files : [];
}

export async function uploadPrivateFile(file: File, thumbnail?: File, fileId?: string): Promise<{ file: PrivateFileItem; updated: boolean; cleanupPending: boolean }> {
  const form = new FormData();
  form.set("file", file, file.name);
  if (thumbnail) form.set("thumbnail", thumbnail, thumbnail.name);
  if (fileId) form.set("fileId", fileId);
  const response = await fetch("/api/private-files/upload", {
    method: "POST",
    headers: await authHeaders(),
    body: form,
  });
  if (!response.ok) throw await responseError(response, "Could not upload this private file.");
  const body = await response.json() as { file?: PrivateFileItem; updated?: boolean; cleanupPending?: boolean };
  if (!body.file) throw new Error("The upload completed without a file record.");
  return { file: body.file, updated: body.updated === true, cleanupPending: body.cleanupPending === true };
}

export async function removePrivateFile(fileId: string): Promise<void> {
  const response = await fetch(`/api/private-files?id=${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: await authHeaders(),
    cache: "no-store",
  });
  if (!response.ok) throw await responseError(response, "Could not remove this private file.");
}

export async function fetchPrivateFilePreview(fileId: string, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch(`/api/private-files?id=${encodeURIComponent(fileId)}&variant=original`, {
    headers: await authHeaders(),
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw await responseError(response, "Could not open this private file.");
  const blob = await response.blob();
  if (blob.size === 0) throw new Error("The file is empty.");
  return blob;
}
