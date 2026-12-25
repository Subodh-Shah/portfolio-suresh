import { describe, expect, it } from "vitest";

import { staticAssetCacheControl } from "../staticAssetCache";

function request(path: string, method = "GET"): Request {
  return new Request(`https://example.test${path}`, { method });
}

function response(contentType: string, status = 200): Response {
  return new Response(null, { status, headers: { "Content-Type": contentType } });
}

describe("static asset cache policy", () => {
  it("caches content-hashed build assets", () => {
    expect(staticAssetCacheControl(request("/assets/index-BTtEk8XG.css"), response("text/css")))
      .toBe("public, max-age=31536000, immutable");
    expect(staticAssetCacheControl(request("/assets/vendor-react-DRW34idl.js", "HEAD"), response("text/javascript", 304)))
      .toBe("public, max-age=31536000, immutable");
  });

  it("revalidates HTML and unversioned assets, including SPA fallbacks", () => {
    expect(staticAssetCacheControl(request("/photos"), response("text/html; charset=utf-8"))).toBe("no-cache");
    expect(staticAssetCacheControl(request("/assets/missing-BTtEk8XG.js"), response("text/html"))).toBe("no-cache");
    expect(staticAssetCacheControl(request("/theme-init.js"), response("text/javascript"))).toBe("no-cache");
  });

  it("leaves errors and non-read requests unchanged", () => {
    expect(staticAssetCacheControl(request("/assets/index-BTtEk8XG.css"), response("text/plain", 404))).toBeNull();
    expect(staticAssetCacheControl(request("/assets/index-BTtEk8XG.css", "POST"), response("text/css"))).toBeNull();
  });
});
