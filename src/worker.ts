import type { B2Env } from "../functions-lib/b2";
import { SECURITY_HEADERS } from "../functions-lib/securityHeaders";
import { handleMediaDownload } from "../functions/api/media/download";
import { handleMediaUpload } from "../functions/api/media/upload";
import { staticAssetCacheControl } from "./utils/staticAssetCache";

interface AssetBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv extends B2Env {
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
    } else if (pathname === "/api/media/download" && request.method === "GET") {
      response = await handleMediaDownload(request, env);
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
    return result;
  },
};
