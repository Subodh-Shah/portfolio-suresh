import { describe, expect, it, vi } from "vitest";

import { RateLimitExceeded, enforceRateLimit } from "../../../functions-lib/rateLimit";

describe("Cloudflare Worker rate limits", () => {
  it("uses the binding with the provided key", async () => {
    const limit = vi.fn().mockResolvedValue({ success: true });
    await expect(enforceRateLimit({ limit }, "upload:admin-uid")).resolves.toBeUndefined();
    expect(limit).toHaveBeenCalledWith({ key: "upload:admin-uid" });
  });

  it("rejects requests when the binding says the limit was exceeded", async () => {
    const limit = vi.fn().mockResolvedValue({ success: false });
    await expect(enforceRateLimit({ limit }, "upload:admin-uid"))
      .rejects.toBeInstanceOf(RateLimitExceeded);
  });

  it("fails closed if the Worker rate-limit binding is missing", async () => {
    await expect(enforceRateLimit(undefined, "upload:admin-uid"))
      .rejects.toThrow("Rate limit binding is not configured.");
  });
});
