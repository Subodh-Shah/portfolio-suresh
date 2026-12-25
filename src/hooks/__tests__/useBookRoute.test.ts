import { describe, expect, it } from "vitest";

import { resolveBookPath } from "../useBookRoute";

describe("resolveBookPath", () => {
  it("keeps the opening and known chapter routes", () => {
    expect(resolveBookPath("/")).toBe("/");
    expect(resolveBookPath("/records")).toBe("/records");
    expect(resolveBookPath("/gallery/")).toBe("/gallery");
    expect(resolveBookPath("/experience")).toBe("/experience");
  });

  it("maps the previous photos route and section hashes to chapters", () => {
    expect(resolveBookPath("/photos")).toBe("/gallery");
    expect(resolveBookPath("/", "#bio")).toBe("/");
    expect(resolveBookPath("/", "#records")).toBe("/records");
    expect(resolveBookPath("/", "#photos")).toBe("/gallery");
    expect(resolveBookPath("/", "#experience")).toBe("/experience");
  });

  it("leaves an unknown pathname intact for the Not Written chapter", () => {
    expect(resolveBookPath("/this/chapter/is/missing/")).toBe("/this/chapter/is/missing");
  });
});
