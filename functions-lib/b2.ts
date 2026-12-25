import { AwsClient } from "aws4fetch";

export interface B2Env {
  B2_BUCKET_NAME?: string;
  B2_REGION?: string;
  B2_S3_ENDPOINT?: string;
  B2_APPLICATION_KEY_ID?: string;
  B2_APPLICATION_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  FIREBASE_WEB_API_KEY?: string;
  VITE_FIREBASE_API_KEY?: string;
  API_RATE_LIMITER?: RateLimitBinding;
  UPLOAD_USER_RATE_LIMITER?: RateLimitBinding;
}

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

function required(env: B2Env, key: keyof B2Env): string {
  const candidate = env[key];
  const value = typeof candidate === "string" ? candidate.trim() : "";
  if (value === "") throw new Error(`Missing server setting: ${key}`);
  return value;
}

export function firebaseProjectId(env: B2Env): string {
  return required({ ...env, FIREBASE_PROJECT_ID: env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID }, "FIREBASE_PROJECT_ID");
}

function b2Client(env: B2Env): { client: AwsClient; bucket: string; endpoint: string; region: string } {
  const region = required(env, "B2_REGION");
  return {
    client: new AwsClient({
      accessKeyId: required(env, "B2_APPLICATION_KEY_ID"),
      secretAccessKey: required(env, "B2_APPLICATION_KEY"),
      service: "s3",
      region,
      retries: 0,
    }),
    bucket: required(env, "B2_BUCKET_NAME"),
    endpoint: (env.B2_S3_ENDPOINT?.trim() || `https://s3.${region}.backblazeb2.com`).replace(/\/+$/, ""),
    region,
  };
}

function encodeObjectKey(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}

export async function presignB2Object(
  env: B2Env,
  method: "GET" | "PUT",
  key: string,
  options: { contentType?: string; download?: boolean } = {},
): Promise<string> {
  const { client, bucket, endpoint } = b2Client(env);
  const url = new URL(`${endpoint}/${encodeURIComponent(bucket)}/${encodeObjectKey(key)}`);
  url.searchParams.set("X-Amz-Expires", "300");
  if (options.download) {
    const filename = key.split("/").at(-1)?.replace(/[\r\n"\\]/g, "_") || "download";
    url.searchParams.set("response-content-disposition", `attachment; filename="${filename}"`);
  }
  const headers = options.contentType ? { "Content-Type": options.contentType } : undefined;
  const signed = await client.sign(new Request(url, { method, headers }), {
    aws: { signQuery: true, allHeaders: Boolean(options.contentType) },
  });
  return signed.url.toString();
}

export function isSafeMediaKey(key: string): boolean {
  if (key.length < 3 || key.length > 500 || key.startsWith("/") || key.includes("\\")) return false;
  const parts = key.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) return false;
  if (["images", "profile", "passport", "resume"].includes(parts[0] ?? "")) return true;
  return parts.length === 6 &&
    parts[0] === "public" &&
    parts[1] === "portfolio" &&
    ["hero", "profile", "passport-photo", "cv"].includes(parts[2] ?? "") &&
    /^\d{4}$/.test(parts[3] ?? "") &&
    /^(0[1-9]|1[0-2])$/.test(parts[4] ?? "") &&
    /^[0-9a-f-]{36}\.(jpg|png|webp|avif|pdf)$/.test(parts[5] ?? "");
}
