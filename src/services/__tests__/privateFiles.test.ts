import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../functions-lib/auth", async (importOriginal) => {
  // eslint-disable-next-line @typescript-eslint/consistent-type-imports
  const actual = await importOriginal<typeof import("../../../functions-lib/auth")>();
  return { ...actual, requireFirebaseAdmin: vi.fn() };
});
vi.mock("../../../functions-lib/b2", async (importOriginal) => {
  // eslint-disable-next-line @typescript-eslint/consistent-type-imports
  const actual = await importOriginal<typeof import("../../../functions-lib/b2")>();
  return { ...actual, presignB2Object: vi.fn(), listB2ObjectVersions: vi.fn() };
});

import { AuthError, requireFirebaseAdmin } from "../../../functions-lib/auth";
import { listB2ObjectVersions, parseB2VersionsPage, presignB2Object } from "../../../functions-lib/b2";
import { handlePrivateFiles, selectPrivateObject } from "../../../functions/api/private-files/index";
import { handlePrivateFileUpload } from "../../../functions/api/private-files/upload";
import { PrivateFilesCatalogDurableObject, type PrivateFile, type PrivateFilesEnv } from "../../../functions-lib/privateFiles";

const file: PrivateFile = {
  id: "document-1",
  filename: "family-record.pdf",
  contentType: "application/pdf",
  originalKey: "private-files/family/document-1.pdf",
  thumbnailKey: "private-files/family/document-1-preview.webp",
};
const env: PrivateFilesEnv = {
  B2_BUCKET_NAME: "bucket",
  B2_REGION: "us-west-004",
  B2_APPLICATION_KEY_ID: "key-id",
  B2_APPLICATION_KEY: "key-secret",
  FIREBASE_PROJECT_ID: "project-id",
  API_RATE_LIMITER: { limit: () => Promise.resolve({ success: true }) },
  PRIVATE_FILES_MANIFEST: JSON.stringify([file]),
};

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe("private file access", () => {
  it("parses stored versions and delete markers from Backblaze listings", () => {
    expect(parseB2VersionsPage(`<ListVersionsResult><Version><Key>private-files/a&amp;b/original.pdf</Key><VersionId>v1</VersionId></Version><DeleteMarker><Key>private-files/a&amp;b/original.pdf</Key><VersionId>v2</VersionId></DeleteMarker><IsTruncated>true</IsTruncated><NextKeyMarker>private-files/a&amp;b/original.pdf</NextKeyMarker><NextVersionIdMarker>v2</NextVersionIdMarker></ListVersionsResult>`)).toEqual({
      versions: [
        { key: "private-files/a&b/original.pdf", versionId: "v1" },
        { key: "private-files/a&b/original.pdf", versionId: "v2" },
      ],
      truncated: true,
      nextKeyMarker: "private-files/a&b/original.pdf",
      nextVersionIdMarker: "v2",
    });
  });

  it("selects a thumbnail for preview and the stored original for download", () => {
    expect(selectPrivateObject(file, "thumbnail")).toBe(file.thumbnailKey);
    expect(selectPrivateObject(file, "original")).toBe(file.originalKey);
  });

  it("denies listing without a verified admin session", async () => {
    vi.mocked(requireFirebaseAdmin).mockRejectedValueOnce(new AuthError("This account is not an admin.", 403));
    const response = await handlePrivateFiles(new Request("https://site.example/api/private-files"), env);
    expect(response.status).toBe(403);
    expect(presignB2Object).not.toHaveBeenCalled();
  });

  it("denies uploads without a verified admin session", async () => {
    vi.mocked(requireFirebaseAdmin).mockRejectedValueOnce(new AuthError("This account is not an admin.", 403));
    const response = await handlePrivateFileUpload(new Request("https://site.example/api/private-files/upload", { method: "POST" }), env);
    expect(response.status).toBe(403);
    expect(presignB2Object).not.toHaveBeenCalled();
  });

  it("removes originals and thumbnails before deleting the catalog entry", async () => {
    vi.mocked(requireFirebaseAdmin).mockResolvedValueOnce("admin-uid");
    vi.mocked(presignB2Object)
      .mockResolvedValueOnce("https://b2.example/original-delete")
      .mockResolvedValueOnce("https://b2.example/thumbnail-delete");
    vi.mocked(listB2ObjectVersions).mockImplementation((_env, prefix) => Promise.resolve(prefix.endsWith("/") ? [] : [{
      key: prefix,
      versionId: prefix === file.originalKey ? "original-v1" : "thumbnail-v1",
    }]));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    let catalogDeleted = false;
    const deleteEnv: PrivateFilesEnv = {
      ...env,
      UPLOAD_USER_RATE_LIMITER: { limit: () => Promise.resolve({ success: true }) },
      PRIVATE_FILES_CATALOG: {
        idFromName: (name) => name,
        get: () => ({ fetch: (request) => {
          if (new URL(request.url).pathname === "/list") return Promise.resolve(Response.json({ files: [file], deletedIds: [] }));
          catalogDeleted = true;
          return Promise.resolve(Response.json({ ok: true }));
        } }),
      },
    };
    const response = await handlePrivateFiles(new Request(`https://site.example/api/private-files?id=${file.id}`, { method: "DELETE" }), deleteEnv);
    expect(response.status).toBe(200);
    expect(catalogDeleted).toBe(true);
    expect(presignB2Object).toHaveBeenNthCalledWith(1, deleteEnv, "DELETE", file.originalKey, { versionId: "original-v1" });
    expect(presignB2Object).toHaveBeenNthCalledWith(2, deleteEnv, "DELETE", file.thumbnailKey, { versionId: "thumbnail-v1" });
  });

  it("stores uploaded file records in the private Durable Object catalog", async () => {
    const records = new Map<string, unknown>();
    const catalog = new PrivateFilesCatalogDurableObject({ storage: {
      get: <T>(key: string) => Promise.resolve(records.get(key) as T | undefined),
      put: <T>(key: string, value: T) => { records.set(key, value); return Promise.resolve(); },
      delete: (key: string) => Promise.resolve(records.delete(key)),
      list: <T>({ prefix }: { prefix: string }) => Promise.resolve(new Map([...records.entries()].filter(([key]) => key.startsWith(prefix)) as Array<[string, T]>)),
    } });
    const write = await catalog.fetch(new Request("https://private-files.internal/put", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(file),
    }));
    const list = await catalog.fetch(new Request("https://private-files.internal/list"));
    expect(write.status).toBe(200);
    expect(await list.json()).toEqual({ files: [file], deletedIds: [] });
    const remove = await catalog.fetch(new Request(`https://private-files.internal/delete?id=${file.id}`, { method: "POST" }));
    const afterRemove = await catalog.fetch(new Request("https://private-files.internal/list"));
    expect(remove.status).toBe(200);
    expect(await afterRemove.json()).toEqual({ files: [], deletedIds: [file.id] });
  });

  it("uploads an original plus a WebP preview into private storage", async () => {
    vi.mocked(requireFirebaseAdmin).mockResolvedValueOnce("admin-uid");
    vi.mocked(presignB2Object)
      .mockResolvedValueOnce("https://b2.example/original-put")
      .mockResolvedValueOnce("https://b2.example/thumbnail-put")
      .mockResolvedValueOnce("https://b2.example/thumbnail-get")
      .mockResolvedValueOnce("https://b2.example/old-original-delete")
      .mockResolvedValueOnce("https://b2.example/old-thumbnail-delete");
    vi.mocked(listB2ObjectVersions).mockImplementation((_env, prefix) => Promise.resolve(prefix.endsWith("/") ? [] : [{
      key: prefix,
      versionId: prefix === file.originalKey ? "original-v1" : "thumbnail-v1",
    }]));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    let stored: unknown;
    const form = new FormData();
    form.set("file", new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "scan.png", { type: "image/png" }));
    form.set("thumbnail", new File([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])], "thumbnail.webp", { type: "image/webp" }));
    const uploadEnv: PrivateFilesEnv = {
      ...env,
      UPLOAD_USER_RATE_LIMITER: { limit: () => Promise.resolve({ success: true }) },
      PRIVATE_FILES_CATALOG: {
        idFromName: (name) => name,
        get: () => ({ fetch: async (request) => {
          stored = await request.json();
          return Response.json({ ok: true });
        } }),
      },
    };

    const response = await handlePrivateFileUpload(new Request("https://site.example/api/private-files/upload", { method: "POST", body: form }), uploadEnv);
    const result = await response.json() as { file: PrivateFile & { thumbnailUrl: string } };
    expect(response.status).toBe(201);
    expect(result.file.filename).toBe("scan.png");
    expect(result.file.contentType).toBe("image/png");
    expect(result.file.originalKey).toMatch(/^private-files\/[0-9a-f-]+\/[0-9a-f-]+\/original\.png$/);
    expect(result.file.thumbnailKey).toMatch(/^private-files\/[0-9a-f-]+\/[0-9a-f-]+\/thumbnail\.webp$/);
    expect(result.file.thumbnailUrl).toBe("https://b2.example/thumbnail-get");
    expect(stored).toMatchObject({ filename: "scan.png", contentType: "image/png" });
  });

  it("replaces a selected private file while retaining its catalog ID", async () => {
    vi.mocked(requireFirebaseAdmin).mockResolvedValueOnce("admin-uid");
    vi.mocked(presignB2Object)
      .mockResolvedValueOnce("https://b2.example/original-put")
      .mockResolvedValueOnce("https://b2.example/thumbnail-put")
      .mockResolvedValueOnce("https://b2.example/thumbnail-get")
      .mockResolvedValueOnce("https://b2.example/old-original-delete")
      .mockResolvedValueOnce("https://b2.example/old-thumbnail-delete");
    vi.mocked(listB2ObjectVersions).mockImplementation((_env, prefix) => Promise.resolve(prefix.endsWith("/") ? [] : [{
      key: prefix,
      versionId: prefix === file.originalKey ? "original-v1" : "thumbnail-v1",
    }]));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    let stored: unknown = file;
    const form = new FormData();
    form.set("fileId", file.id);
    form.set("file", new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "updated.png"));
    form.set("thumbnail", new File([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])], "thumbnail.webp"));
    const updateEnv: PrivateFilesEnv = {
      ...env,
      UPLOAD_USER_RATE_LIMITER: { limit: () => Promise.resolve({ success: true }) },
      PRIVATE_FILES_CATALOG: {
        idFromName: (name) => name,
        get: () => ({ fetch: async (request) => {
          if (new URL(request.url).pathname === "/list") return Response.json({ files: [file], deletedIds: [] });
          stored = await request.json();
          return Response.json({ ok: true });
        } }),
      },
    };

    const response = await handlePrivateFileUpload(new Request("https://site.example/api/private-files/upload", { method: "POST", body: form }), updateEnv);
    const result = await response.json() as { updated: boolean; file: PrivateFile };
    expect(response.status).toBe(201);
    expect(result.updated).toBe(true);
    expect(result.file.id).toBe(file.id);
    expect(result.file.filename).toBe("updated.png");
    expect(result.file.originalKey).not.toBe(file.originalKey);
    expect(stored).toMatchObject({ id: file.id, filename: "updated.png" });
    expect(presignB2Object).toHaveBeenCalledWith(updateEnv, "DELETE", file.originalKey, { versionId: "original-v1" });
    expect(presignB2Object).toHaveBeenCalledWith(updateEnv, "DELETE", file.thumbnailKey, { versionId: "thumbnail-v1" });
  });

  it("streams original bytes and preserves content type and filename", async () => {
    vi.mocked(requireFirebaseAdmin).mockResolvedValueOnce("admin-uid");
    vi.mocked(presignB2Object).mockResolvedValueOnce("https://b2.example/original");
    const originalBytes = new Uint8Array([0, 255, 12, 34, 200]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(originalBytes, {
      headers: { "Content-Type": "application/pdf" },
    })));

    const response = await handlePrivateFiles(new Request(
      "https://site.example/api/private-files?id=document-1&variant=original",
      { headers: { Authorization: "Bearer admin-token" } },
    ), env);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toContain('filename="family-record.pdf"');
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual(Array.from(originalBytes));
    expect(presignB2Object).toHaveBeenCalledWith(env, "GET", file.originalKey);
  });
});
