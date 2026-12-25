import type { RateLimitBinding } from "./b2";

export class RateLimitExceeded extends Error {
  constructor(readonly retryAfterSeconds = 60) {
    super("Request rate limit exceeded.");
    this.name = "RateLimitExceeded";
  }
}

/** Uses Cloudflare's rate-limit binding; a missing binding fails closed. */
export async function enforceRateLimit(
  binding: RateLimitBinding | undefined,
  key: string,
): Promise<void> {
  if (binding === undefined) throw new Error("Rate limit binding is not configured.");
  const result = await binding.limit({ key });
  if (!result.success) throw new RateLimitExceeded();
}

/** Cloudflare supplies this header at the edge; never trust X-Forwarded-For. */
export function clientRateLimitKey(request: Request, scope: string): string {
  const ip = request.headers.get("CF-Connecting-IP")?.trim() || "local";
  const path = new URL(request.url).pathname;
  return `${scope}:${path}:${ip}`;
}
