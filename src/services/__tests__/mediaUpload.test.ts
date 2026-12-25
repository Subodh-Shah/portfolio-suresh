import { describe, expect, it } from "vitest";

import { validateMediaFile } from "../mediaUpload";

function headerFor(type: string): Uint8Array {
  const signatures: Record<string, number[]> = {
    "image/jpeg": [0xff, 0xd8, 0xff, 0x00],
    "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    "image/webp": [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50],
    "image/avif": [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0x00, 0x00, 0x00, 0x00],
    "application/pdf": [0x25, 0x50, 0x44, 0x46, 0x2d],
  };
  return new Uint8Array(signatures[type] ?? [0x3c, 0x73, 0x76, 0x67]);
}

function file(type: string, size: number, actualType = type): Pick<File, "type" | "size" | "slice"> {
  const header = headerFor(actualType);
  const buffer = header.buffer.slice(header.byteOffset, header.byteOffset + header.byteLength) as ArrayBuffer;
  return { type, size, slice: () => new Blob([buffer]) };
}

describe("validateMediaFile", () => {
  it("accepts supported image signatures up to 5 MiB for profile and hero media", async () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/avif"]) {
      await expect(validateMediaFile(file(type, 5 * 1024 * 1024), "profile")).resolves.toBe(type);
      await expect(validateMediaFile(file(type, 32), "hero")).resolves.toBe(type);
      await expect(validateMediaFile(file(type, 32), "passport")).resolves.toBe(type);
    }
  });

  it("accepts PDF signatures up to 10 MiB for a resume", async () => {
    await expect(validateMediaFile(file("application/pdf", 10 * 1024 * 1024), "resume"))
      .resolves.toBe("application/pdf");
  });

  it("rejects unsupported signatures and images over 5 MiB", async () => {
    for (const candidate of [
      file("image/svg+xml", 8),
      file("image/png", 5 * 1024 * 1024 + 1),
      file("application/pdf", 5),
    ]) {
      await expect(validateMediaFile(candidate, "hero")).rejects.toMatchObject({ code: "invalid-input" });
    }
  });

  it("rejects non-PDF signatures and files over 10 MiB", async () => {
    for (const candidate of [
      file("image/jpeg", 4),
      file("application/pdf", 10 * 1024 * 1024 + 1),
    ]) {
      await expect(validateMediaFile(candidate, "resume")).rejects.toThrow();
    }
  });

  it("uses file bytes instead of the browser MIME label", async () => {
    await expect(validateMediaFile(file("application/octet-stream", 32, "image/jpeg"), "hero"))
      .resolves.toBe("image/jpeg");
  });
});
