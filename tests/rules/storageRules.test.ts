import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

const PROJECT_ID = "demo-portfolio-suresh";
const FIRESTORE_HOST = "127.0.0.1";
const FIRESTORE_PORT = 8080;
const STORAGE_HOST = "127.0.0.1";
const STORAGE_PORT = 9199;
const ADMIN_UID = "storage-admin";
const OTHER_UID = "other-user";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: FIRESTORE_HOST, port: FIRESTORE_PORT },
    storage: {
      host: STORAGE_HOST,
      port: STORAGE_PORT,
      rules: await readFile(new URL("../../storage.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearStorage();
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context
      .firestore()
      .doc(`admins/${ADMIN_UID}`)
      .set({ role: "admin" });
  });
});

afterAll(async () => {
  if (testEnv) await testEnv.cleanup();
});

function upload(
  storage: ReturnType<
    ReturnType<RulesTestEnvironment["authenticatedContext"]>["storage"]
  >,
  path: string,
  data: string,
  contentType: string,
): Promise<void> {
  return storage
    .ref(path)
    .putString(data, "raw", { contentType })
    .then(() => undefined);
}

describe("Firebase Storage rules", () => {
  it("lets visitors read public portfolio media", async () => {
    const adminStorage = testEnv.authenticatedContext(ADMIN_UID).storage();
    await assertSucceeds(
      upload(adminStorage, "images/work.webp", "image bytes", "image/webp"),
    );

    await assertSucceeds(
      testEnv.unauthenticatedContext().storage().ref("images/work.webp").getMetadata(),
    );
  });

  it("allows an admin to upload profile and hero image types", async () => {
    const storage = testEnv.authenticatedContext(ADMIN_UID).storage();
    await assertSucceeds(
      upload(storage, "profile/passport.jpg", "image bytes", "image/jpeg"),
    );
    await assertSucceeds(
      upload(storage, "images/work.avif", "image bytes", "image/avif"),
    );
  });

  it("allows a passport-size photo in its distinct storage path", async () => {
    await assertSucceeds(
      upload(
        testEnv.authenticatedContext(ADMIN_UID).storage(),
        "passport/passport-photo.jpg",
        "image bytes",
        "image/jpeg",
      ),
    );
  });

  it("allows the remaining supported image MIME types", async () => {
    const storage = testEnv.authenticatedContext(ADMIN_UID).storage();
    await assertSucceeds(
      upload(storage, "profile/photo.png", "image bytes", "image/png"),
    );
    await assertSucceeds(
      upload(storage, "images/portrait.webp", "image bytes", "image/webp"),
    );
  });

  it("allows an admin to upload a PDF resume", async () => {
    await assertSucceeds(
      upload(
        testEnv.authenticatedContext(ADMIN_UID).storage(),
        "resume/cv.pdf",
        "pdf bytes",
        "application/pdf",
      ),
    );
  });

  it("denies uploads from unauthenticated and non-admin users", async () => {
    await assertFails(
      upload(
        testEnv.unauthenticatedContext().storage(),
        "images/guest.webp",
        "image bytes",
        "image/webp",
      ),
    );
    await assertFails(
      upload(
        testEnv.authenticatedContext(OTHER_UID).storage(),
        "images/guest.webp",
        "image bytes",
        "image/webp",
      ),
    );
  });

  it("denies unsupported MIME types and file classes", async () => {
    const storage = testEnv.authenticatedContext(ADMIN_UID).storage();
    await assertFails(
      upload(storage, "profile/avatar.svg", "svg bytes", "image/svg+xml"),
    );
    await assertFails(
      upload(storage, "resume/cv.pdf", "not a pdf", "text/plain"),
    );
  });

  it("denies unsupported paths and non-admin deletes", async () => {
    const adminStorage = testEnv.authenticatedContext(ADMIN_UID).storage();
    await assertSucceeds(
      upload(adminStorage, "images/work.png", "image bytes", "image/png"),
    );
    await assertFails(
      upload(adminStorage, "misc/work.png", "image bytes", "image/png"),
    );
    await assertFails(
      testEnv.authenticatedContext(OTHER_UID).storage().ref("images/work.png").delete(),
    );
    await assertSucceeds(adminStorage.ref("images/work.png").delete());
  });

  it("enforces the 10 MiB image and 20 MiB resume size limits", async () => {
    const storage = testEnv.authenticatedContext(ADMIN_UID).storage();
    const tooLargeImage = "x".repeat(10 * 1024 * 1024 + 1);
    const tooLargeResume = "x".repeat(20 * 1024 * 1024 + 1);
    await assertFails(
      upload(storage, "images/oversized.webp", tooLargeImage, "image/webp"),
    );
    await assertFails(
      upload(storage, "resume/oversized.pdf", tooLargeResume, "application/pdf"),
    );
  });
});
