import { describe, expect, it } from "vitest";

import { resolveBookPath, resolveBookSection } from "../useBookRoute";

describe("resolveBookPath", () => {
  it("keeps the hybrid home and dedicated routes", () => {
    expect(resolveBookPath("/")).toBe("/");
    expect(resolveBookPath("/documents")).toBe("/documents");
    expect(resolveBookPath("/photos")).toBe("/photos");
  });

  it("maps previous section routes to their current destinations", () => {
    expect(resolveBookPath("/records")).toBe("/documents");
    expect(resolveBookPath("/gallery")).toBe("/photos");
    expect(resolveBookPath("/experience")).toBe("/");
  });

  it("keeps all four Index hashes on the home route", () => {
    expect(resolveBookPath("/", "#documents")).toBe("/");
    expect(resolveBookPath("/", "#records")).toBe("/");
    expect(resolveBookPath("/", "#photos")).toBe("/");
    expect(resolveBookPath("/", "#gallery")).toBe("/");
  });

  it("keeps Profile and Experience hashes on the home route", () => {
    expect(resolveBookPath("/", "#profile")).toBe("/");
    expect(resolveBookPath("/", "#bio")).toBe("/");
    expect(resolveBookPath("/", "#experience")).toBe("/");
  });

  it("leaves unknown routes intact for the Not Written page", () => {
    expect(resolveBookPath("/this/chapter/is/missing/")).toBe("/this/chapter/is/missing");
    expect(resolveBookPath("/this/chapter/is/missing", "#photos")).toBe("/this/chapter/is/missing");
  });
});

describe("resolveBookSection", () => {
  it("resolves Profile and Experience home anchors", () => {
    expect(resolveBookSection("/", "#profile")).toBe("profile");
    expect(resolveBookSection("/", "#bio")).toBe("profile");
    expect(resolveBookSection("/", "#experience")).toBe("experience");
    expect(resolveBookSection("/experience")).toBe("experience");
  });

  it("resolves Documents and Photos routes from canonical and legacy locations", () => {
    expect(resolveBookSection("/documents")).toBe("documents");
    expect(resolveBookSection("/records")).toBe("documents");
    expect(resolveBookSection("/", "#documents")).toBe("documents");
    expect(resolveBookSection("/", "#records")).toBe("documents");
    expect(resolveBookSection("/photos")).toBe("photos");
    expect(resolveBookSection("/gallery")).toBe("photos");
    expect(resolveBookSection("/", "#photos")).toBe("photos");
    expect(resolveBookSection("/", "#gallery")).toBe("photos");
  });

  it("defaults home to Profile and leaves unknown paths unselected", () => {
    expect(resolveBookSection("/")).toBe("profile");
    expect(resolveBookSection("/this/chapter/is/missing")).toBe("");
  });
});
