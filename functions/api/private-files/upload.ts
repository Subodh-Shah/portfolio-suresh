import { presignB2Object } from "../../../functions-lib/b2";
import { AuthError, requireFirebaseAdmin } from "../../../functions-lib/auth";
import { readBoundedRequestBody, RequestBodyTooLargeError } from "../../../functions-lib/http";
import {
  MAX_IMAGE_BYTES,
  MAX_RESUME_BYTES,
  MediaPolicyError,
  validateMediaHeader,
} from "../../../functions-lib/mediaPolicy";
import { findListedPrivateFile, isSafePrivateFilename, listPrivateFiles, storePrivateFile, type PrivateFile, type PrivateFilesEnv } from "../../../functions-lib/privateFiles";
import { clientRateLimitKey, enforceRateLimit, RateLimitExceeded } from "../../../functions-lib/rateLimit";
import { cleanupSupersededObjects } from "./storage";

const MAX_MULTIPART_BYTES = MAX_RESUME_BYTES + MAX_IMAGE_BYTES + 256 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "application/pdf": "pdf",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function uploadObject(env: PrivateFilesEnv, key: string, contentType: string, bytes: Uint8Array): Promise<void> {
  const signed = await presignB2Object(env, "PUT", key, { contentType });
  const response = await fetch(signed, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: bytes.slice().buffer,
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error("Backblaze rejected the private upload.");
}

/** Authenticated Admin upload. Files and their catalog records remain private. */
export async function handlePrivateFileUpload(request: Request, env: PrivateFilesEnv): Promise<Response> {
  try {
    await enforceRateLimit(env.API_RATE_LIMITER, clientRateLimitKey(request, "api"));
    const uid = await requireFirebaseAdmin(request, env);
    await enforceRateLimit(env.UPLOAD_USER_RATE_LIMITER, `private-upload:${uid}`);
    if (!env.PRIVATE_FILES_CATALOG) return json({ error: "Private uploads are not configured." }, 503);
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

    const body = await readBoundedRequestBody(request, MAX_MULTIPART_BYTES);
    const formBuffer = new ArrayBuffer(body.byteLength);
    new Uint8Array(formBuffer).set(body);
    const formRequest = new Request(request.url, { method: "POST", headers: request.headers, body: formBuffer });
    const form = await formRequest.formData();
    const original = form.get("file");
    const thumbnail = form.get("thumbnail");
    const requestedId = form.get("fileId");
    if (!(original instanceof File)) return json({ error: "Choose a file to upload." }, 400);
    if (thumbnail !== null && !(thumbnail instanceof File)) return json({ error: "Invalid preview file." }, 400);
    const filename = original.name;
    if (!isSafePrivateFilename(filename)) return json({ error: "The filename is not supported." }, 400);
    if (requestedId !== null && (typeof requestedId !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(requestedId))) {
      return json({ error: "The file to replace is invalid." }, 400);
    }
    const existing = typeof requestedId === "string" ? await findListedPrivateFile(env, requestedId) : undefined;
    if (typeof requestedId === "string" && !existing) return json({ error: "The file to replace was not found." }, 404);
    const originalBytes = new Uint8Array(await original.arrayBuffer());
    const originalHeader = originalBytes.subarray(0, 64);
    const detected = originalBytes[0] === 0x25
      ? validateMediaHeader(originalHeader, originalBytes.byteLength, "resume")
      : validateMediaHeader(originalHeader, originalBytes.byteLength, "hero");
    if (detected === "application/pdf" && thumbnail !== null) return json({ error: "PDF files do not need an image preview." }, 400);
    if (detected !== "application/pdf" && thumbnail === null) return json({ error: "An image preview is required." }, 400);

    let thumbnailBytes: Uint8Array | null = null;
    if (thumbnail instanceof File) {
      thumbnailBytes = new Uint8Array(await thumbnail.arrayBuffer());
      const thumbnailType = validateMediaHeader(thumbnailBytes.subarray(0, 64), thumbnailBytes.byteLength, "hero");
      if (thumbnailType !== "image/webp") return json({ error: "Image previews must be WebP." }, 400);
    }

    const id = existing?.id ?? crypto.randomUUID();
    const revision = crypto.randomUUID();
    const prefix = `private-files/${id}/${revision}`;
    const originalKey = `${prefix}/original.${extensions[detected]}`;
    const thumbnailKey = thumbnailBytes === null ? undefined : `${prefix}/thumbnail.webp`;
    await uploadObject(env, originalKey, detected, originalBytes);
    if (thumbnailBytes !== null && thumbnailKey !== undefined) {
      await uploadObject(env, thumbnailKey, "image/webp", thumbnailBytes);
    }
    const file: PrivateFile = {
      id,
      filename,
      contentType: detected,
      originalKey,
      ...(thumbnailKey === undefined ? {} : { thumbnailKey }),
    };
    const previousFiles = existing ? await listPrivateFiles(env) : [];
    const sharedKeys = new Set(previousFiles
      .filter((item) => item.id !== id)
      .flatMap((item) => [item.originalKey, item.thumbnailKey, ...(item.cleanupKeys ?? [])])
      .filter((key): key is string => key !== undefined));
    const nextKeys = new Set([originalKey, ...(thumbnailKey ? [thumbnailKey] : [])]);
    const cleanupKeys = [...new Set([
      ...(existing?.cleanupKeys ?? []),
      ...(existing ? [existing.originalKey, ...(existing.thumbnailKey ? [existing.thumbnailKey] : [])] : []),
    ])].filter((key) => !sharedKeys.has(key) && !nextKeys.has(key));
    const candidate: PrivateFile = existing
      ? { ...file, cleanupKeys, cleanupPrefix: `private-files/${id}/` }
      : file;
    await storePrivateFile(env, candidate);
    const cleaned = existing ? await cleanupSupersededObjects(env, candidate, previousFiles) : file;
    const cleanupPending = (cleaned.cleanupKeys?.length ?? 0) > 0 || cleaned.cleanupPrefix !== undefined;
    if (existing) await storePrivateFile(env, cleaned);
    const thumbnailUrl = thumbnailKey === undefined ? null : await presignB2Object(env, "GET", thumbnailKey);
    return json({
      file: { ...file, thumbnailUrl, downloadUrl: `/api/private-files?id=${encodeURIComponent(id)}&variant=original` },
      updated: existing !== undefined,
      cleanupPending,
    }, 201);
  } catch (error) {
    if (error instanceof RateLimitExceeded) return json({ error: "Too many upload requests. Wait a minute and try again." }, 429);
    if (error instanceof RequestBodyTooLargeError) return json({ error: "The upload exceeds the allowed size." }, 413);
    if (error instanceof AuthError) return json({ error: error.message }, error.status);
    if (error instanceof MediaPolicyError) return json({ error: error.message }, 400);
    return json({ error: "The private upload service is not configured or could not complete the upload." }, 503);
  }
}
