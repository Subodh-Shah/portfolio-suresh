import { describe, expect, it } from "vitest";

import { adminGateView } from "../adminGateState";

describe("admin route gate", () => {
  it("covers signed-out and membership lifecycle states", () => {
    expect(adminGateView("loading", "idle")).toBe("loading");
    expect(adminGateView("unauthenticated", "idle")).toBe("signed-out");
    expect(adminGateView("authenticated", "idle")).toBe("checking");
    expect(adminGateView("authenticated", "checking")).toBe("checking");
    expect(adminGateView("authenticated", "denied")).toBe("denied");
    expect(adminGateView("authenticated", "error")).toBe("error");
    expect(adminGateView("authenticated", "verified")).toBe("verified");
  });
});
