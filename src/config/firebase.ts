import {
  getApp,
  getApps,
  initializeApp,
  type FirebaseApp,
} from "firebase/app";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";

import { createAppError } from "../utils/firebaseErrors";

/**
 * Firebase client configuration.
 *
 * - `npm run dev` loads `.env.development`, which sets
 *   VITE_USE_FIREBASE_EMULATORS=true. Emulator mode uses fixed demo values
 *   and never reads real Firebase project settings, so development can never
 *   reach production data.
 * - Production builds load `.env.production` (emulator off) and require the
 *   public Firebase web app values from `.env.local` or the host environment.
 * - All VITE_ values ship in the browser bundle by design. They are project
 *   identifiers, not secrets; never put service-account keys or B2 app keys in
 *   any VITE_ variable.
 */

export const EMULATOR_PROJECT_ID = "demo-portfolio-suresh";
export const EMULATOR_HOST = "127.0.0.1";
export const AUTH_EMULATOR_PORT = 9099;
export const FIRESTORE_EMULATOR_PORT = 8080;

interface FirebaseEnv {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  useEmulators: boolean;
}

type ConfigState =
  | { ok: true; env: FirebaseEnv }
  | { ok: false; missing: string[]; message: string };

function readEnv(): ConfigState {
  const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true";

  if (useEmulators) {
    return {
      ok: true,
      env: {
        apiKey: "demo-api-key",
        authDomain: `${EMULATOR_PROJECT_ID}.firebaseapp.com`,
        projectId: EMULATOR_PROJECT_ID,
        storageBucket: `${EMULATOR_PROJECT_ID}.appspot.com`,
        messagingSenderId: "0",
        appId: "1:0:web:demo",
        useEmulators: true,
      },
    };
  }

  const env: FirebaseEnv = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "",
    useEmulators: false,
  };

  const missing = (
    ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"] as const
  ).filter((key) => env[key] === "");

  if (missing.length > 0) {
    return {
      ok: false,
      missing: [...missing],
      message:
        "Firebase is not configured. Copy .env.example to .env.local and fill in the Firebase web app values, or use the Firebase Emulator Suite for local development.",
    };
  }

  return { ok: true, env };
}

const configState = readEnv();

/** True when the app is wired to the local Firebase Emulator Suite. */
export const isEmulatorMode: boolean =
  configState.ok && configState.env.useEmulators;

/** Human-readable setup hint when required Firebase env values are absent. */
export const firebaseSetupMessage: string | null = configState.ok
  ? null
  : configState.message;

interface FirebaseRuntime {
  app: FirebaseApp;
  db: Firestore;
  useEmulators: boolean;
}

interface FirebaseGlobal {
  __portfolioSureshRuntime?: FirebaseRuntime;
  __portfolioSureshFirestoreEmulatorConnected?: boolean;
}

const globalScope = globalThis as typeof globalThis & FirebaseGlobal;

/**
 * Lazily initializes Firebase and returns the Firestore instance.
 * Throws a normalized AppError when Firebase is not configured.
 */
export function getFirebaseRuntime(): FirebaseRuntime {
  if (!configState.ok) {
    throw createAppError("invalid-input", configState.message);
  }

  const existing = globalScope.__portfolioSureshRuntime;
  if (existing !== undefined) return existing;

  const { env } = configState;
  const app =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          apiKey: env.apiKey,
          authDomain: env.authDomain,
          projectId: env.projectId,
          storageBucket: env.storageBucket,
          messagingSenderId: env.messagingSenderId,
          appId: env.appId,
        });
  const db = getFirestore(app);

  if (
    env.useEmulators &&
    globalScope.__portfolioSureshFirestoreEmulatorConnected !== true
  ) {
    connectFirestoreEmulator(db, EMULATOR_HOST, FIRESTORE_EMULATOR_PORT);
    globalScope.__portfolioSureshFirestoreEmulatorConnected = true;
  }

  const runtime: FirebaseRuntime = {
    app,
    db,
    useEmulators: env.useEmulators,
  };
  globalScope.__portfolioSureshRuntime = runtime;
  return runtime;
}
