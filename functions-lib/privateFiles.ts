import type { B2Env } from "./b2";

export interface PrivateFile {
  id: string;
  filename: string;
  contentType: string;
  originalKey: string;
  thumbnailKey?: string;
  cleanupKeys?: string[];
  cleanupPrefix?: string;
}

export interface PrivateFilesEnv extends B2Env {
  /** JSON array of records: {id, filename, contentType, originalKey, thumbnailKey}. */
  PRIVATE_FILES_MANIFEST?: string;
  /** Worker-only catalog for files uploaded from the Admin panel. */
  PRIVATE_FILES_CATALOG?: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
}

interface PrivateFilesCatalogState {
  storage: {
    get<T>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T): Promise<void>;
    delete(key: string): Promise<boolean>;
    list<T>(options: { prefix: string }): Promise<Map<string, T>>;
  };
}

/** Durable private catalog. It is reachable only through the Worker's binding. */
export class PrivateFilesCatalogDurableObject {
  constructor(private readonly state: PrivateFilesCatalogState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/list" && request.method === "GET") {
      const records = await this.state.storage.list<PrivateFile>({ prefix: "file:" });
      const deletedIds = [...(await this.state.storage.list<boolean>({ prefix: "deleted:" })).keys()]
        .map((key) => key.slice("deleted:".length));
      return Response.json({ files: [...records.values()], deletedIds });
    }
    if (url.pathname === "/put" && request.method === "POST") {
      const record = parseFile(await request.json());
      if (!record) return new Response("Invalid file record.", { status: 400 });
      await this.state.storage.put(`file:${record.id}`, record);
      await this.state.storage.delete(`deleted:${record.id}`);
      return Response.json({ ok: true });
    }
    if (url.pathname === "/delete" && request.method === "POST") {
      const id = url.searchParams.get("id") ?? "";
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) return new Response("Invalid file ID.", { status: 400 });
      await this.state.storage.delete(`file:${id}`);
      await this.state.storage.put(`deleted:${id}`, true);
      return Response.json({ ok: true });
    }
    return new Response("Not found.", { status: 404 });
  }
}

function isPrivateKey(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 15 || value.length > 500 || value.includes("\\")) return false;
  const parts = value.split("/");
  return parts[0] === "private-files" && parts.length >= 2 &&
    parts.every((part) => part !== "" && part !== "." && part !== "..");
}

function isContentType(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(value);
}

function parseFile(value: unknown): PrivateFile | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(record.id) ||
    typeof record.filename !== "string" || !isSafePrivateFilename(record.filename) ||
    !isContentType(record.contentType) ||
    !isPrivateKey(record.originalKey) ||
    (record.thumbnailKey !== undefined && (!isPrivateKey(record.thumbnailKey) || record.originalKey === record.thumbnailKey)) ||
    (record.cleanupKeys !== undefined && (!Array.isArray(record.cleanupKeys) || !record.cleanupKeys.every(isPrivateKey))) ||
    (record.cleanupPrefix !== undefined && record.cleanupPrefix !== `private-files/${record.id}/`)
  ) return null;
  return {
    id: record.id,
    filename: record.filename,
    contentType: record.contentType,
    originalKey: record.originalKey,
    ...(typeof record.thumbnailKey === "string" ? { thumbnailKey: record.thumbnailKey } : {}),
    ...(Array.isArray(record.cleanupKeys) ? { cleanupKeys: record.cleanupKeys } : {}),
    ...(typeof record.cleanupPrefix === "string" ? { cleanupPrefix: record.cleanupPrefix } : {}),
  };
}

/** Parses only explicitly configured private-file records; there is no discovery or sample data. */
export function getPrivateFiles(env: PrivateFilesEnv): PrivateFile[] {
  const manifest = env.PRIVATE_FILES_MANIFEST?.trim();
  if (!manifest) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(manifest);
  } catch {
    throw new Error("PRIVATE_FILES_MANIFEST must contain a JSON array.");
  }
  if (!Array.isArray(parsed)) throw new Error("PRIVATE_FILES_MANIFEST must contain a JSON array.");
  const files = parsed.map(parseFile);
  if (files.some((file) => file === null)) throw new Error("PRIVATE_FILES_MANIFEST contains an invalid record.");
  const validFiles = files as PrivateFile[];
  if (new Set(validFiles.map((file) => file.id)).size !== validFiles.length) {
    throw new Error("PRIVATE_FILES_MANIFEST contains duplicate IDs.");
  }
  return validFiles;
}

export function findPrivateFile(env: PrivateFilesEnv, id: string): PrivateFile | undefined {
  return getPrivateFiles(env).find((file) => file.id === id);
}

/** Includes files uploaded through the private Admin endpoint. */
export async function listPrivateFiles(env: PrivateFilesEnv): Promise<PrivateFile[]> {
  const filesById = new Map(getPrivateFiles(env).map((file) => [file.id, file]));
  const catalog = env.PRIVATE_FILES_CATALOG;
  if (!catalog) return [...filesById.values()];
  const stub = catalog.get(catalog.idFromName("private-files"));
  const response = await stub.fetch(new Request("https://private-files.internal/list"));
  if (!response.ok) throw new Error("Private file catalog is unavailable.");
  const stored = await response.json() as { files?: unknown; deletedIds?: unknown };
  if (!Array.isArray(stored.files) || !Array.isArray(stored.deletedIds)) throw new Error("Private file catalog returned invalid data.");
  for (const id of stored.deletedIds) if (typeof id === "string") filesById.delete(id);
  for (const candidate of stored.files) {
    const record = parseFile(candidate);
    if (record) filesById.set(record.id, record);
  }
  return [...filesById.values()];
}

export async function storePrivateFile(env: PrivateFilesEnv, file: PrivateFile): Promise<void> {
  const catalog = env.PRIVATE_FILES_CATALOG;
  if (!catalog) throw new Error("Private file catalog is not configured.");
  const stub = catalog.get(catalog.idFromName("private-files"));
  const response = await stub.fetch(new Request("https://private-files.internal/put", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(file),
  }));
  if (!response.ok) throw new Error("Private file could not be added to the catalog.");
}

export async function removePrivateFileFromCatalog(env: PrivateFilesEnv, id: string): Promise<void> {
  const catalog = env.PRIVATE_FILES_CATALOG;
  if (!catalog) throw new Error("Private file catalog is not configured.");
  const stub = catalog.get(catalog.idFromName("private-files"));
  const response = await stub.fetch(new Request(`https://private-files.internal/delete?id=${encodeURIComponent(id)}`, { method: "POST" }));
  if (!response.ok) throw new Error("Private file could not be removed from the catalog.");
}

export async function findListedPrivateFile(env: PrivateFilesEnv, id: string): Promise<PrivateFile | undefined> {
  return (await listPrivateFiles(env)).find((file) => file.id === id);
}

export function isSafePrivateFilename(filename: string): boolean {
  if (filename.length === 0 || filename.length > 180 || filename === "." || filename === "..") return false;
  for (const character of filename) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 32 || code === 127 || character === "/" || character === "\\") return false;
  }
  return true;
}
