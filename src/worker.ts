import { SECURITY_HEADERS } from "../functions-lib/securityHeaders";
import { handleMediaDownload } from "../functions/api/media/download";
import { handleMediaUpload } from "../functions/api/media/upload";
import { handleMediaCleanup } from "../functions/api/media/cleanup";
import { handlePrivateFiles } from "../functions/api/private-files";
import { handlePrivateFileUpload } from "../functions/api/private-files/upload";
import type { PrivateFilesEnv } from "../functions-lib/privateFiles";
import { createPasswordResetHandlers, type PasswordResetEnv } from "../functions-lib/passwordResetRuntime";
export { PasswordResetDurableObject } from "../functions-lib/passwordResetRuntime";
export { PrivateFilesCatalogDurableObject } from "../functions-lib/privateFiles";
import { staticAssetCacheControl } from "./utils/staticAssetCache";

interface AssetBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv extends PrivateFilesEnv, PasswordResetEnv {
  ASSETS: AssetBinding;
}

function applySecurityHeaders(response: Response, request: Request): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (name === "Strict-Transport-Security" && new URL(request.url).protocol !== "https:") continue;
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const { pathname } = new URL(request.url);
    let response: Response;

    if (pathname === "/api/media/upload" && request.method === "POST") {
      response = await handleMediaUpload(request, env);
    } else if (pathname === "/api/media/cleanup") {
      response = await handleMediaCleanup(request, env);
    } else if (pathname === "/api/media/download" && request.method === "GET") {
      response = await handleMediaDownload(request, env);
    } else if (pathname === "/api/private-files") {
      response = await handlePrivateFiles(request, env);
    } else if (pathname === "/api/private-files/upload") {
      response = await handlePrivateFileUpload(request, env);
    } else if (pathname === "/api/admin/password-reset/request" || pathname === "/api/admin/password-reset/verify") {
      try {
        const handlers = createPasswordResetHandlers(env);
        response = pathname.endsWith("/request") ? await handlers.request(request) : await handlers.verify(request);
      } catch {
        response = Response.json({ message: "Password reset is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
      }
    } else if (pathname.startsWith("/api/")) {
      response = new Response("Not found.", { status: 404 });
    } else {
      response = await env.ASSETS.fetch(request);
    }

    const result = applySecurityHeaders(response, request);
    if (!pathname.startsWith("/api/")) {
      const cacheControl = staticAssetCacheControl(request, result);
      if (cacheControl !== null) result.headers.set("Cache-Control", cacheControl);
    }
    if (pathname.startsWith("/api/")) {
      // Structured request summaries are collected by Cloudflare Logs.
      // eslint-disable-next-line no-console
      console.log(JSON.stringify({ area: "media-api", method: request.method, status: result.status }));
    }
    return result;
  },
};
