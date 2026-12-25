import { defineConfig } from "vitest/config";

// Unit tests for pure logic (content normalization, validation, error
// mapping, caching, media resolution). No DOM and no Firebase connection —
// those run fast on every change.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
