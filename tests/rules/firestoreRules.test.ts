import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";

const PROJECT_ID = "demo-portfolio-suresh";
const ADMIN_UID = "firestore-admin";
const OTHER_UID = "other-user";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: await readFile(new URL("../../firestore.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(`admins/${ADMIN_UID}`).set({ role: "admin" });
    await context.firestore().doc("site/public").set({
      name: "Suresh",
      updatedAt: new Date(),
    });
  });
});

afterAll(async () => {
  if (testEnv) await testEnv.cleanup();
});

describe("Firestore rules", () => {
  it("allows a public get of site/public", async () => {
    const publicDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(publicDb.doc("site/public").get());
  });

  it("denies public collection listing and reads of other docs", async () => {
    const publicDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(publicDb.collection("site").get());
    await assertFails(publicDb.doc("admins/someone").get());
  });

  it("allows admin content writes stamped with server time", async () => {
    const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
    await assertSucceeds(
      adminDb.doc("site/public").set({
        name: "Suresh updated",
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      }),
    );
  });

  it("denies non-admin writes and writes with client timestamps", async () => {
    const otherDb = testEnv.authenticatedContext(OTHER_UID).firestore();
    await assertFails(
      otherDb.doc("site/public").set({
        name: "Unauthorized",
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      }),
    );

    const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
    await assertFails(
      adminDb.doc("site/public").set({
        name: "Stale timestamp",
        updatedAt: new Date(),
      }),
    );
  });

  it("allows users to read only their own membership, never write membership", async () => {
    const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
    await assertSucceeds(adminDb.doc(`admins/${ADMIN_UID}`).get());
    await assertFails(adminDb.doc(`admins/${OTHER_UID}`).get());
    await assertFails(
      adminDb.doc(`admins/${OTHER_UID}`).set({ role: "admin" }),
    );
  });
});
