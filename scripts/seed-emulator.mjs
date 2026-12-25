#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
/**
 * Seeds the local Firebase Emulator Suite for development:
 *
 *   1. Creates the admin Auth user (Auth emulator REST API).
 *   2. Writes admins/{uid} with role "admin" (Firestore emulator REST API).
 *   3. Overwrites site/public with the bundled starter content
 *      (src/content/starter-site.json).
 *
 * Firestore writes are authenticated as the emulator super-user ("owner"),
 * which bypasses Security Rules — mirroring how admin membership and the
 * first content document are created out-of-band in the Firebase console for
 * a real project. All data is local-only and reset when the emulator stops
 * (unless the emulator exports data on exit).
 *
 * Usage:
 *   npm run emulators        # terminal 1
 *   npm run seed:emulator    # terminal 2
 *
 * Credentials can be overridden with SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
 */

import { readFile } from "node:fs/promises";

const EMULATOR_HOST = "127.0.0.1";
const AUTH_PORT = 9099;
const FIRESTORE_PORT = 8080;
const PROJECT_ID = "demo-portfolio-suresh";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "portfolio123";

const AUTH_BASE = `http://${EMULATOR_HOST}:${AUTH_PORT}/identitytoolkit.googleapis.com/v1`;
const FIRESTORE_BASE = `http://${EMULATOR_HOST}:${FIRESTORE_PORT}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

/** Converts a plain JS value into the Firestore REST API value format. */
function toFirestoreValue(value) {
  if (value === null) return { nullValue: null };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(toFirestoreValue) } };
  }
  switch (typeof value) {
    case "string":
      return { stringValue: value };
    case "boolean":
      return { booleanValue: value };
    case "number":
      return Number.isInteger(value)
        ? { integerValue: String(value) }
        : { doubleValue: value };
    case "object": {
      return { mapValue: { fields: toFirestoreFields(value) } };
    }
    default:
      throw new Error(
        `Cannot convert value of type ${typeof value} to Firestore fields.`,
      );
  }
}

function toFirestoreFields(record) {
  const fields = {};
  for (const [key, value] of Object.entries(record)) {
    fields[key] = toFirestoreValue(value);
  }
  return fields;
}

async function fetchJson(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    console.error(
      `Could not reach ${url}.\n` +
        "Are the emulators running? Start them with `npm run emulators` first.",
    );
    process.exit(1);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      body?.error?.message ?? `HTTP ${response.status} ${response.statusText}`;
    return { ok: false, status: response.status, message, body };
  }
  return { ok: true, status: response.status, body };
}

/** Creates the admin user, or signs in if it already exists. Returns localId. */
async function ensureAuthUser() {
  const signUp = await fetchJson(`${AUTH_BASE}/accounts:signUp?key=fake-api-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });

  if (signUp.ok) {
    const uid = signUp.body?.localId;
    if (typeof uid !== "string" || uid === "") {
      console.error("Auth emulator did not return a user id. Aborting.");
      process.exit(1);
    }
    console.log(`Created Auth user ${ADMIN_EMAIL} (${uid}).`);
    return uid;
  }

  if (signUp.message !== "EMAIL_EXISTS") {
    console.error(`Could not create the Auth user: ${signUp.message}`);
    process.exit(1);
  }

  // User already exists — verify the password works and reuse the uid.
  const signIn = await fetchJson(
    `${AUTH_BASE}/accounts:signInWithPassword?key=fake-api-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    },
  );

  const uid = signIn.body?.localId;
  if (!signIn.ok || typeof uid !== "string" || uid === "") {
    console.error(
      `Auth user ${ADMIN_EMAIL} already exists, but ${ADMIN_PASSWORD} does not ` +
        "work for it. Set SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD to match, or " +
        "clear the emulator Auth data and re-run the seed.",
    );
    process.exit(1);
  }
  console.log(`Auth user ${ADMIN_EMAIL} already exists (${uid}); reusing it.`);
  return uid;
}

/** Writes a document as the emulator super-user (bypasses Security Rules). */
async function writeDocument(documentPath, record) {
  const result = await fetchJson(
    `${FIRESTORE_BASE}/${documentPath}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer owner",
      },
      body: JSON.stringify({ fields: toFirestoreFields(record) }),
    },
  );

  if (!result.ok) {
    console.error(`Could not write ${documentPath}: ${result.message}`);
    process.exit(1);
  }
  console.log(`Wrote ${documentPath}.`);
}

async function main() {
  if (ADMIN_PASSWORD.length < 6) {
    console.error("SEED_ADMIN_PASSWORD must be at least 6 characters.");
    process.exit(1);
  }

  const starterPath = new URL("../src/content/starter-site.json", import.meta.url);
  const starterSite = JSON.parse(await readFile(starterPath, "utf8"));

  console.log(`Seeding project "${PROJECT_ID}" on ${EMULATOR_HOST}…\n`);

  const uid = await ensureAuthUser();
  await writeDocument(`admins/${uid}`, { role: "admin" });
  await writeDocument("site/public", {
    ...starterSite,
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
  });

  console.log(`
Seed complete.

  Admin login: ${ADMIN_EMAIL}
  Password:    ${ADMIN_PASSWORD}
  Emulator UI: http://${EMULATOR_HOST}:4000

These credentials exist only in the local emulator — never in production.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
