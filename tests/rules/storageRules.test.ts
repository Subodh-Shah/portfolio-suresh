import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

const PROJECT_ID = "demo-portfolio-suresh";
const STORAGE_HOST = "127.0.0.1";
const STORAGE_PORT = 9199;

let testEnv: RulesTestEnvironment;

async function uploadUnusedStorage(path: string): Promise<void> {
  await testEnv.authenticatedContext("any-user").storage().ref(path)
    .putString("image bytes", "raw", { contentType: "image/webp" });
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    storage: {
      host: STORAGE_HOST,
      port: STORAGE_PORT,
      rules: await readFile(new URL("../../storage.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearStorage();
});

afterAll(async () => {
  if (testEnv) await testEnv.cleanup();
});

describe("Firebase Storage rules", () => {
  it("denies reads and writes because Firebase Storage is not used by this app", async () => {
    const path = "images/unused.webp";
    await assertFails(
      testEnv.unauthenticatedContext().storage().ref(path).getMetadata(),
    );
    await assertFails(uploadUnusedStorage(path));
  });
});
