import { it, expect } from "vitest";
import { MAX_SOCIAL_LINKS, MAX_EXPERIENCE_ENTRIES } from "../siteValidation";

it("probe values", () => {
  expect(MAX_SOCIAL_LINKS).toBe(8);
  expect(MAX_EXPERIENCE_ENTRIES).toBe(20);
});
