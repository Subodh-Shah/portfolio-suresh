import { describe, expect, it } from "vitest";

import {
  createAppError,
  getFirebaseCode,
  isAppError,
  toAppError,
} from "../firebaseErrors";

describe("getFirebaseCode", () => {
  it("reads the code from error-like values", () => {
    expect(getFirebaseCode({ code: "auth/invalid-credential" })).toBe(
      "auth/invalid-credential",
    );
    expect(getFirebaseCode(new Error("nope"))).toBeNull();
    expect(getFirebaseCode(null)).toBeNull();
    expect(getFirebaseCode("string")).toBeNull();
    expect(getFirebaseCode({ code: 42 })).toBeNull();
  });
});

describe("toAppError", () => {
  it("maps known Firebase Auth codes", () => {
    const error = toAppError({ code: "auth/invalid-credential" });
    expect(error.code).toBe("unauthenticated");
    expect(error.message).toBe("Your session has expired. Please sign in again.");
  });

  it("maps known Firestore codes", () => {
    const error = toAppError({ code: "firestore/permission-denied" });
    expect(error.code).toBe("permission-denied");
  });

  it("falls back to the context code for unknown errors", () => {
    const error = toAppError(new Error("boom"), "unavailable");
    expect(error.code).toBe("unavailable");
    expect(error.message).toBe(
      "The service is temporarily unavailable. Please try again.",
    );
    expect(error.cause).toBeInstanceOf(Error);
  });

  it("uses unknown when no context is given", () => {
    const error = toAppError("mystery");
    expect(error.code).toBe("unknown");
  });

  it("keeps context for unmapped firebase codes", () => {
    const error = toAppError({ code: "auth/some-new-code" }, "network");
    expect(error.code).toBe("network");
  });

  it("returns AppError values untouched", () => {
    const existing = createAppError("quota", "Custom message");
    expect(toAppError(existing)).toBe(existing);
  });
});

describe("createAppError / isAppError", () => {
  it("builds an error with a stable code and optional cause", () => {
    const cause = new Error("root cause");
    const error = createAppError("not-found", "Missing", cause);
    expect(error.code).toBe("not-found");
    expect(error.message).toBe("Missing");
    expect(error.cause).toBe(cause);
    expect(isAppError(error)).toBe(true);
  });

  it("defaults the message to the public text for the code", () => {
    const error = createAppError("network");
    expect(error.message).toBe(
      "A network error occurred. Check your connection and try again.",
    );
  });

  it("isAppError rejects plain errors and non-errors", () => {
    expect(isAppError(new Error("plain"))).toBe(false);
    expect(isAppError(null)).toBe(false);
    expect(isAppError({ code: "network", message: "fake" })).toBe(false);
    expect(isAppError({ code: "not-a-code", message: "fake" })).toBe(false);
  });
});
