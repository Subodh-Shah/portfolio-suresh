const OTP_TTL_SECONDS = 600;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 5;

export interface ResetRecord {
  hash: string;
  expiresAt: number;
  attempts: number;
  resendAt: number;
  used: boolean;
}

export interface ResetStore {
  get(key: string): Promise<ResetRecord | null>;
  put(key: string, record: ResetRecord, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
  increment(key: string, ttlSeconds: number): Promise<number>;
  issue(key: string, record: ResetRecord, now: number, ttlSeconds: number): Promise<boolean>;
  claim(key: string, hash: string, now: number, maxAttempts: number): Promise<ResetResult>;
}

export interface ResetDependencies {
  store: ResetStore;
  sendCode(recipient: string, code: string): Promise<void>;
  updatePassword(email: string, password: string): Promise<void>;
  pepper: string;
  now?: () => number;
  random?: (length: number) => Uint8Array;
}

export type ResetResult = "accepted" | "invalid" | "expired" | "attempt-limit" | "cooldown" | "rate-limited";

const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

async function sha256(value: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}

function secureRandom(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

function makeCode(random: (length: number) => Uint8Array): string {
  const value = new DataView(random(4).buffer).getUint32(0, false) % 1_000_000;
  return String(value).padStart(6, "0");
}

function resetKey(email: string): string {
  return `admin-password-reset:${email.toLowerCase()}`;
}

/** Always sends only to the configured address. Caller should return the same public response for every address. */
export async function requestPasswordReset(
  deps: ResetDependencies,
  input: { email: string; configuredEmail: string; ipKey: string },
): Promise<ResetResult> {
  const now = deps.now?.() ?? Date.now();
  const ipCount = await deps.store.increment(`reset-ip:${input.ipKey}`, 3600);
  const emailCount = await deps.store.increment(`reset-email:${input.configuredEmail.toLowerCase()}`, 3600);
  if (ipCount > 5 || emailCount > 5) return "rate-limited";
  if (input.email.trim().toLowerCase() !== input.configuredEmail.trim().toLowerCase()) return "accepted";

  const key = resetKey(input.configuredEmail);
  const code = makeCode(deps.random ?? secureRandom);
  const issued = await deps.store.issue(key, {
    hash: await sha256(`${deps.pepper}:${code}`),
    expiresAt: now + OTP_TTL_SECONDS * 1000,
    attempts: 0,
    resendAt: now + RESEND_COOLDOWN_SECONDS * 1000,
    used: false,
  }, now, OTP_TTL_SECONDS);
  if (!issued) return "cooldown";
  try {
    await deps.sendCode(input.configuredEmail, code);
  } catch {
    await deps.store.delete(key);
    throw new Error("Email delivery failed.");
  }
  return "accepted";
}

export async function redeemPasswordReset(
  deps: ResetDependencies,
  input: { email: string; configuredEmail: string; code: string; password: string },
): Promise<ResetResult> {
  if (input.email.trim().toLowerCase() !== input.configuredEmail.trim().toLowerCase()) return "invalid";
  if (input.password.length < 6 || input.password.length > 128) return "invalid";
  const key = resetKey(input.configuredEmail);
  const now = deps.now?.() ?? Date.now();
  const claim = await deps.store.claim(key, await sha256(`${deps.pepper}:${input.code}`), now, MAX_ATTEMPTS);
  if (claim !== "accepted") return claim;

  // Claim in the atomic store before calling Firebase so concurrent requests cannot reuse it.
  await deps.updatePassword(input.configuredEmail, input.password);
  return "accepted";
}

export const passwordResetLimits = { otpTtlSeconds: OTP_TTL_SECONDS, resendCooldownSeconds: RESEND_COOLDOWN_SECONDS, maxAttempts: MAX_ATTEMPTS } as const;

export function passwordResetHandlers(deps: ResetDependencies, configuredEmail: string) {
  const generic = { message: "If the account is eligible, a code will be sent." };
  return {
    async request(request: Request): Promise<Response> {
      if (request.method !== "POST") return new Response("Method not allowed.", { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
      try {
        const body = await request.json() as { email?: unknown };
        if (typeof body.email !== "string" || body.email.length > 320) return Response.json(generic, { headers: { "Cache-Control": "no-store" } });
        const ipKey = request.headers.get("CF-Connecting-IP")?.trim() || "local";
        const result = await requestPasswordReset(deps, { email: body.email, configuredEmail, ipKey });
        if (result === "cooldown") return Response.json(generic, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(RESEND_COOLDOWN_SECONDS) } });
        if (result === "rate-limited") return Response.json(generic, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "3600" } });
        return Response.json(generic, { headers: { "Cache-Control": "no-store" } });
      } catch {
        return Response.json({ message: "Password reset is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
      }
    },
    async verify(request: Request): Promise<Response> {
      if (request.method !== "POST") return new Response("Method not allowed.", { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
      try {
        const body = await request.json() as { email?: unknown; code?: unknown; password?: unknown };
        if (typeof body.email !== "string" || typeof body.code !== "string" || typeof body.password !== "string" || body.email.length > 320 || body.code.length > 32 || body.password.length > 128) {
          return Response.json({ message: "The code or password is invalid or expired." }, { status: 400, headers: { "Cache-Control": "no-store" } });
        }
        const result = await redeemPasswordReset(deps, { email: body.email, configuredEmail, code: body.code, password: body.password });
        if (result === "accepted") return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
        const status = result === "attempt-limit" ? 429 : 400;
        return Response.json({ message: result === "expired" ? "The code has expired. Request a new code." : "The code or password is invalid or expired." }, { status, headers: { "Cache-Control": "no-store" } });
      } catch {
        return Response.json({ message: "Password reset is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
      }
    },
  };
}
