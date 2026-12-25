import { presignB2Object, type B2Env } from "../../../functions-lib/b2";
import { AuthError, requireFirebaseAdmin } from "../../../functions-lib/auth";
import { RequestBodyTooLargeError, readBoundedRequestBody } from "../../../functions-lib/http";
import {
  MAX_IMAGE_BYTES,
  MAX_RESUME_BYTES,
  MediaPolicyError,
  validateMediaHeader,
  type MediaUploadCategory,
} from "../../../functions-lib/mediaPolicy";
import { clientRateLimitKey, enforceRateLimit, RateLimitExceeded } from "../../../functions-lib/rateLimit";

const uploadCategories = new Set<MediaUploadCategory>(["hero", "profile", "passport", "resume"]);

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
};

const STORAGE_FULL_MESSAGE = "Backblaze rejected this upload because the storage cap has been reached. Free storage in Backblaze or adjust the account cap, then try again.";

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function isStorageCapError(body: string): boolean {
  const normalized = body.toLowerCase();
  const code = normalized.match(/<code>\s*([^<]+)\s*<\/code>/)?.[1]?.trim();
  return code === "cap_exceeded" || /(?:storage|usage) cap (?:has been )?exceeded|storage is full/.test(normalized);
}

export async function handleMediaUpload(request: Request, env: B2Env): Promise<Response> {
  try {
    await enforceRateLimit(env.API_RATE_LIMITER, clientRateLimitKey(request, "api"));
    const uid = await requireFirebaseAdmin(request, env);
    await enforceRateLimit(env.UPLOAD_USER_RATE_LIMITER, `upload:${uid}`);

    const categoryValue = request.headers.get("X-Media-Category") ?? "";
    if (!uploadCategories.has(categoryValue as MediaUploadCategory)) {
      return json({ error: "Invalid upload category." }, 400);
    }
    const category = categoryValue as MediaUploadCategory;

    const contentLength = request.headers.get("Content-Length");
    const declaredSize = contentLength === null ? Number.NaN : Number(contentLength);
    const maxBytes = category === "resume" ? MAX_RESUME_BYTES : MAX_IMAGE_BYTES;
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      return json({
        error: category === "resume"
          ? "Choose a PDF file up to 10 MiB."
          : "Choose a JPEG, PNG, WebP, or AVIF image up to 5 MiB.",
      }, 413);
    }

    const bytes = await readBoundedRequestBody(request, maxBytes);
    const contentType = validateMediaHeader(bytes.subarray(0, 64), bytes.byteLength, category);

    const extension = extensions[contentType];
    const folderByCategory: Record<MediaUploadCategory, string> = {
      hero: "hero",
      profile: "profile",
      passport: "passport-photo",
      resume: "cv",
    };
    const now = new Date();
    const key = `public/portfolio/${folderByCategory[category]}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${extension}`;
    const uploadUrl = await presignB2Object(env, "PUT", key, { contentType });
    const uploaded = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: bytes.slice().buffer,
      signal: AbortSignal.timeout(60_000),
    });
    if (!uploaded.ok) {
      const providerError = await uploaded.text();
      if (isStorageCapError(providerError)) {
        return json({ code: "storage-full", error: STORAGE_FULL_MESSAGE }, 507);
      }
      return json({ error: "Backblaze rejected the upload. Check the bucket settings and try again." }, 502);
    }
    return json({ key, contentType });
  } catch (error) {
    if (error instanceof RateLimitExceeded) {
      return new Response(JSON.stringify({ code: "rate-limited", error: "Too many upload requests. Wait a minute and try again." }), {
        status: 429,
        headers: { "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8", "Retry-After": String(error.retryAfterSeconds) },
      });
    }
    if (error instanceof RequestBodyTooLargeError) {
      return json({ error: "The upload is larger than the allowed file size." }, 413);
    }
    if (error instanceof AuthError) return json({ error: error.message }, error.status);
    if (error instanceof MediaPolicyError) return json({ error: error.message }, 400);
    return json({ error: "The upload service is not configured or could not complete the upload." }, 503);
  }
}
