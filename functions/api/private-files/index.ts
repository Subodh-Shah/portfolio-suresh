import { presignB2Object } from "../../../functions-lib/b2";
import { AuthError, requireFirebaseAdmin } from "../../../functions-lib/auth";
import { findListedPrivateFile, listPrivateFiles, removePrivateFileFromCatalog, storePrivateFile, type PrivateFile, type PrivateFilesEnv } from "../../../functions-lib/privateFiles";
import { clientRateLimitKey, enforceRateLimit, RateLimitExceeded } from "../../../functions-lib/rateLimit";
import { cleanupSupersededObjects, deletePrivateFileObjects, sweepUnreferencedPrivateObjects } from "./storage";

type PrivateVariant = "thumbnail" | "original";

export function selectPrivateObject(file: PrivateFile, variant: PrivateVariant): string {
  return variant === "thumbnail" ? file.thumbnailKey ?? "" : file.originalKey;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function safeFilename(filename: string): string {
  return filename.replace(/[\r\n"\\]/g, "_");
}

async function cleanPendingRevisions(env: PrivateFilesEnv, files: PrivateFile[]): Promise<void> {
  for (const file of files) {
    if ((file.cleanupKeys?.length ?? 0) === 0 && file.cleanupPrefix === undefined) continue;
    const cleaned = await cleanupSupersededObjects(env, file, files);
    await storePrivateFile(env, cleaned);
  }
}

/** Private collection API. Every operation verifies Firebase ID token and admin membership. */
export async function handlePrivateFiles(request: Request, env: PrivateFilesEnv): Promise<Response> {
  try {
    await enforceRateLimit(env.API_RATE_LIMITER, clientRateLimitKey(request, "api"));
    const uid = await requireFirebaseAdmin(request, env);

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const variant = url.searchParams.get("variant");
    if (request.method === "DELETE") {
      await enforceRateLimit(env.UPLOAD_USER_RATE_LIMITER, `private-manage:${uid}`);
      if (!id) return json({ error: "File ID is required." }, 400);
      const files = await listPrivateFiles(env);
      const file = files.find((item) => item.id === id);
      if (!file) return json({ error: "Not found." }, 404);
      if (!env.PRIVATE_FILES_CATALOG) return json({ error: "Private file management is not configured." }, 503);
      if (!await deletePrivateFileObjects(env, file, files)) return json({ error: "The file could not be fully removed from private storage. Try again." }, 502);
      await removePrivateFileFromCatalog(env, id);
      return json({ ok: true });
    }
    if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);

    if (!id && !variant) {
      const files = await listPrivateFiles(env);
      await cleanPendingRevisions(env, files);
      await sweepUnreferencedPrivateObjects(env, files);
      const entries = await Promise.all(files.map(async (file) => ({
        id: file.id,
        filename: file.filename,
        contentType: file.contentType,
        thumbnailUrl: file.thumbnailKey ? await presignB2Object(env, "GET", file.thumbnailKey) : null,
        downloadUrl: `/api/private-files?id=${encodeURIComponent(file.id)}&variant=original`,
      })));
      return json({ files: entries });
    }

    if (!id || (variant !== "thumbnail" && variant !== "original")) {
      return json({ error: "Not found." }, 404);
    }
    const file = await findListedPrivateFile(env, id);
    if (!file) return json({ error: "Not found." }, 404);
    const key = selectPrivateObject(file, variant);
    if (key === "") return json({ error: "Not found." }, 404);
    if (variant === "thumbnail") {
      const location = await presignB2Object(env, "GET", key);
      return new Response(null, {
        status: 302,
        headers: { Location: location, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
      });
    }

    // Stream the stored object through the Worker so the original bytes and stored
    // content type are preserved while the manifest controls the download filename.
    const sourceUrl = await presignB2Object(env, "GET", key);
    const source = await fetch(sourceUrl, { signal: AbortSignal.timeout(60_000) });
    if (!source.ok || !source.body) return json({ error: "The private file is unavailable." }, 502);
    const contentType = source.headers.get("Content-Type") ?? file.contentType;
    return new Response(source.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${safeFilename(file.filename)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof RateLimitExceeded) {
      return json({ error: "Too many requests. Wait a minute and try again." }, 429);
    }
    if (error instanceof AuthError) return json({ error: error.message }, error.status);
    return json({ error: "The private file service is not configured or could not complete the request." }, 503);
  }
}
