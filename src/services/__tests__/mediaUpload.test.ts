import { describe, expect, it } from "vitest";

import { isAppError } from "../../utils/firebaseErrors";
import { validateMediaFile } from "../mediaUpload";

function file(type: string, size: number): Pick<File, "type" | "size"> {
  return { type, size };
}

describe("validateMediaFile", () => {
  it("accepts supported image formats up to 10 MiB for profile and hero media", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/avif"]) {
      expect(() => validateMediaFile(file(type, 10 * 1024 * 1024), "profile")).not.toThrow();
      expect(() => validateMediaFile(file(type, 1), "hero")).not.toThrow();
      expect(() => validateMediaFile(file(type, 1), "passport")).not.toThrow();
    }
  });

  it("accepts PDFs up to 20 MiB for a resume", () => {
    expect(() => validateMediaFile(file("application/pdf", 20 * 1024 * 1024), "resume"))
      .not.toThrow();
  });

  it("rejects unsupported image types and images over 10 MiB", () => {
    for (const candidate of [
      file("image/svg+xml", 1),
      file("image/png", 10 * 1024 * 1024 + 1),
      file("application/pdf", 1),
    ]) {
      try {
        validateMediaFile(candidate, "hero");
        throw new Error("Expected the file to be rejected.");
      } catch (error) {
        expect(isAppError(error)).toBe(true);
        if (isAppError(error)) expect(error.code).toBe("invalid-input");
      }
    }
  });

  it("rejects non-PDF and over 20 MiB resume files", () => {
    for (const candidate of [
      file("image/jpeg", 1),
      file("application/pdf", 20 * 1024 * 1024 + 1),
    ]) {
      expect(() => validateMediaFile(candidate, "resume")).toThrow(
        "Choose a PDF file up to 20 MB.",
      );
    }
  });
});
