import { SignJWT, importPKCS8 } from "jose";

import { passwordResetHandlers, type ResetDependencies, type ResetRecord, type ResetResult, type ResetStore } from "./passwordReset";

export interface PasswordResetEnv {
  PASSWORD_RESET_DO?: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
  RESET_OTP_PEPPER?: string;
  ADMIN_GMAIL_ADDRESS?: string;
  PASSWORD_RESET_EMAIL_URL?: string;
  PASSWORD_RESET_EMAIL_API_KEY?: string;
  PASSWORD_RESET_EMAIL_FROM?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_ADMIN_CLIENT_EMAIL?: string;
  FIREBASE_ADMIN_PRIVATE_KEY?: string;
}

interface ResetDurableObjectState {
  storage: {
    get<T>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T, options?: { expirationTtl?: number }): Promise<void>;
    delete(key: string): Promise<boolean>;
    transaction<T>(callback: (transaction: ResetDurableObjectState["storage"]) => Promise<T>): Promise<T>;
  };
}

/** Named singleton for the single configured Admin account; issue and claim use atomic storage transactions. */
export class PasswordResetDurableObject {
  constructor(private readonly state: ResetDurableObjectState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const body = request.method === "POST" ? await request.json() as Record<string, unknown> : {};
    const key = typeof body.key === "string" ? body.key : url.searchParams.get("key") ?? "";
    if (!key || key.length > 512) return new Response("Bad request.", { status: 400 });

    if (url.pathname === "/get") return Response.json(await this.state.storage.get<ResetRecord>(key) ?? null);
    if (url.pathname === "/put" && request.method === "POST") {
      await this.state.storage.put(key, body.record, { expirationTtl: Number(body.ttlSeconds) });
      return Response.json({ ok: true });
    }
    if (url.pathname === "/delete" && request.method === "POST") {
      await this.state.storage.delete(key);
      return Response.json({ ok: true });
    }
    if (url.pathname === "/increment" && request.method === "POST") {
      const ttlSeconds = Number(body.ttlSeconds);
      const count = await this.state.storage.transaction(async (transaction) => {
        const previous = await transaction.get<number>(key) ?? 0;
        const next = previous + 1;
        await transaction.put(key, next, { expirationTtl: ttlSeconds });
        return next;
      });
      return Response.json({ count });
    }
    if (url.pathname === "/issue" && request.method === "POST") {
      const record = body.record as ResetRecord;
      const now = Number(body.now);
      const ttlSeconds = Number(body.ttlSeconds);
      const issued = await this.state.storage.transaction(async (transaction) => {
        const previous = await transaction.get<ResetRecord>(key);
        if (previous && previous.resendAt > now) return false;
        await transaction.put(key, record, { expirationTtl: ttlSeconds });
        return true;
      });
      return Response.json({ issued });
    }
    if (url.pathname === "/claim" && request.method === "POST") {
      const hash = typeof body.hash === "string" ? body.hash : "";
      const now = Number(body.now);
      const maxAttempts = Number(body.maxAttempts);
      const result = await this.state.storage.transaction(async (transaction): Promise<ResetResult> => {
        const record = await transaction.get<ResetRecord>(key);
        if (!record || record.used) return "invalid";
        if (record.expiresAt <= now) {
          await transaction.delete(key);
          return "expired";
        }
        if (record.attempts >= maxAttempts) return "attempt-limit";
        if (record.hash !== hash) {
          record.attempts += 1;
          await transaction.put(key, record, { expirationTtl: Math.max(1, Math.ceil((record.expiresAt - now) / 1000)) });
          return record.attempts >= maxAttempts ? "attempt-limit" : "invalid";
        }
        record.used = true;
        record.hash = "";
        await transaction.put(key, record, { expirationTtl: 1 });
        return "accepted";
      });
      return Response.json({ result });
    }
    return new Response("Not found.", { status: 404 });
  }
}

function required(env: PasswordResetEnv, name: keyof PasswordResetEnv): string {
  const value = env[name];
  if (typeof value !== "string" || !value.trim()) throw new Error(`Missing server setting: ${name}`);
  return value.trim();
}

function makeStore(env: PasswordResetEnv): ResetStore {
  const namespace = env.PASSWORD_RESET_DO;
  if (!namespace) throw new Error("Password reset Durable Object binding is required.");
  const stub = namespace.get(namespace.idFromName("configured-admin"));
  async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
    const response = await stub.fetch(new Request(`https://password-reset.internal${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }));
    if (!response.ok) throw new Error("Password reset storage is unavailable.");
    return await response.json() as T;
  }
  return {
    async get(key) { return call<ResetRecord | null>(`/get?key=${encodeURIComponent(key)}`, {}); },
    put: async (key, record, ttlSeconds) => { await call("/put", { key, record, ttlSeconds }); },
    delete: async (key) => { await call("/delete", { key }); },
    async increment(key) {
      const result = await call<{ count: number }>("/increment", { key, ttlSeconds: 3600 });
      return result.count;
    },
    async issue(key, record, now, ttlSeconds) {
      const result = await call<{ issued: boolean }>("/issue", { key, record, now, ttlSeconds });
      return result.issued;
    },
    async claim(key, hash, now, maxAttempts) {
      const result = await call<{ result: ResetResult }>("/claim", { key, hash, now, maxAttempts });
      return result.result;
    },
  };
}

async function googleAccessToken(env: PasswordResetEnv): Promise<string> {
  const email = required(env, "FIREBASE_ADMIN_CLIENT_EMAIL");
  const pem = required(env, "FIREBASE_ADMIN_PRIVATE_KEY").replace(/\\n/g, "\n");
  const key = await importPKCS8(pem, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/identitytoolkit" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(email)
    .setSubject(email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("Firebase Admin token exchange failed.");
  const body = await response.json() as { access_token?: string };
  if (!body.access_token) throw new Error("Firebase Admin token exchange returned no token.");
  return body.access_token;
}

async function updateFirebasePassword(env: PasswordResetEnv, email: string, password: string): Promise<void> {
  const project = encodeURIComponent(required(env, "FIREBASE_PROJECT_ID"));
  const token = await googleAccessToken(env);
  const endpoint = `https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:lookup`;
  const lookup = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: [email] }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!lookup.ok) throw new Error("Firebase account lookup failed.");
  const accounts = await lookup.json() as { users?: Array<{ localId?: string; email?: string }> };
  const user = accounts.users?.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase() && candidate.localId);
  if (!user?.localId) throw new Error("Configured Firebase admin account was not found.");

  const update = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:update`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ localId: user.localId, password, validSince: String(Math.floor(Date.now() / 1000)) }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!update.ok) throw new Error("Firebase password update failed.");
}

async function sendResetEmail(env: PasswordResetEnv, recipient: string, code: string): Promise<void> {
  // Resend's email API contract; URL is configurable for compatible internal providers.
  const url = required(env, "PASSWORD_RESET_EMAIL_URL");
  if (new URL(url).protocol !== "https:") throw new Error("Password reset email URL must use HTTPS.");
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${required(env, "PASSWORD_RESET_EMAIL_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: required(env, "PASSWORD_RESET_EMAIL_FROM"),
      to: [recipient],
      subject: "Your Admin password reset code",
      text: `Your one-time Admin reset code is ${code}. It expires in 10 minutes. If you did not request it, ignore this message.`,
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("Password reset email delivery failed.");
}

/** Create Worker handlers without exposing secrets or privileged Firebase credentials to the browser. */
export function createPasswordResetHandlers(env: PasswordResetEnv) {
  const deps: ResetDependencies = {
    store: makeStore(env),
    pepper: required(env, "RESET_OTP_PEPPER"),
    sendCode: (recipient, code) => sendResetEmail(env, recipient, code),
    updatePassword: (email, password) => updateFirebasePassword(env, email, password),
  };
  return passwordResetHandlers(deps, required(env, "ADMIN_GMAIL_ADDRESS"));
}
