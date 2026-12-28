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
  method: "GET" | "PUT" | "DELETE",
  key: string,
  options: { contentType?: string; download?: boolean; versionId?: string } = {},
): Promise<string> {
  const { client, bucket, endpoint } = b2Client(env);
  const url = new URL(`${endpoint}/${encodeURIComponent(bucket)}/${encodeObjectKey(key)}`);
  url.searchParams.set("X-Amz-Expires", "300");
  if (options.versionId) url.searchParams.set("versionId", options.versionId);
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

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function parseB2ListPage(xml: string): { keys: string[]; truncated: boolean; continuationToken?: string } {
  const keys = [...xml.matchAll(/<Key>([\s\S]*?)<\/Key>/g)].map((match) => decodeXml(match[1] ?? ""));
  const truncated = /<IsTruncated>true<\/IsTruncated>/i.test(xml);
  const token = xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1];
  return { keys, truncated, ...(token ? { continuationToken: decodeXml(token) } : {}) };
}

export interface B2ObjectVersion {
  key: string;
  versionId: string;
}

export function parseB2VersionsPage(xml: string): {
  versions: B2ObjectVersion[];
  truncated: boolean;
  nextKeyMarker?: string;
  nextVersionIdMarker?: string;
} {
  const versions: B2ObjectVersion[] = [];
  for (const match of xml.matchAll(/<(?:Version|DeleteMarker)>([\s\S]*?)<\/(?:Version|DeleteMarker)>/g)) {
    const block = match[1] ?? "";
    const key = block.match(/<Key>([\s\S]*?)<\/Key>/)?.[1];
    const versionId = block.match(/<VersionId>([\s\S]*?)<\/VersionId>/)?.[1];
    if (key !== undefined && versionId !== undefined) versions.push({ key: decodeXml(key), versionId: decodeXml(versionId) });
  }
  const nextKeyMarker = xml.match(/<NextKeyMarker>([\s\S]*?)<\/NextKeyMarker>/)?.[1];
  const nextVersionIdMarker = xml.match(/<NextVersionIdMarker>([\s\S]*?)<\/NextVersionIdMarker>/)?.[1];
  return {
    versions,
    truncated: /<IsTruncated>true<\/IsTruncated>/i.test(xml),
    ...(nextKeyMarker ? { nextKeyMarker: decodeXml(nextKeyMarker) } : {}),
    ...(nextVersionIdMarker ? { nextVersionIdMarker: decodeXml(nextVersionIdMarker) } : {}),
  };
}

/** Lists every stored version and delete marker under an app-owned B2 prefix. */
export async function listB2ObjectVersions(env: B2Env, prefix: string): Promise<B2ObjectVersion[]> {
  const { client, bucket, endpoint } = b2Client(env);
  const versions: B2ObjectVersion[] = [];
  let keyMarker: string | undefined;
  let versionIdMarker: string | undefined;
  do {
    const url = new URL(`${endpoint}/${encodeURIComponent(bucket)}/`);
    url.searchParams.set("versions", "");
    url.searchParams.set("prefix", prefix);
    url.searchParams.set("max-keys", "1000");
    if (keyMarker) url.searchParams.set("key-marker", keyMarker);
    if (versionIdMarker) url.searchParams.set("version-id-marker", versionIdMarker);
    const signed = await client.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });
    const response = await fetch(signed.url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error("Backblaze could not list private object versions.");
    const page = parseB2VersionsPage(await response.text());
    versions.push(...page.versions);
    keyMarker = page.truncated ? page.nextKeyMarker : undefined;
    versionIdMarker = page.truncated ? page.nextVersionIdMarker : undefined;
    if (page.truncated && !keyMarker) throw new Error("Backblaze returned an incomplete version listing.");
  } while (keyMarker !== undefined);
  return versions;
}

/** Lists keys from a private B2 prefix using a short-lived signed S3 request. */
export async function listB2ObjectKeys(env: B2Env, prefix: string): Promise<string[]> {
  const { client, bucket, endpoint } = b2Client(env);
  const keys: string[] = [];
  let continuationToken: string | undefined;
  do {
    const url = new URL(`${endpoint}/${encodeURIComponent(bucket)}/`);
    url.searchParams.set("list-type", "2");
    url.searchParams.set("prefix", prefix);
    url.searchParams.set("max-keys", "1000");
    if (continuationToken) url.searchParams.set("continuation-token", continuationToken);
    const signed = await client.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });
    const response = await fetch(signed.url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error("Backblaze could not list private objects.");
    const page = parseB2ListPage(await response.text());
    keys.push(...page.keys);
    continuationToken = page.truncated ? page.continuationToken : undefined;
    if (page.truncated && !continuationToken) throw new Error("Backblaze returned an incomplete object listing.");
  } while (continuationToken !== undefined);
  return keys;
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
