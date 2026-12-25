import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

import {
  AUTH_EMULATOR_PORT,
  EMULATOR_HOST,
  getFirebaseRuntime,
} from "./firebase";

/**
 * Auth is initialized separately from Firestore so firebase/auth is only
 * loaded by the lazily imported admin bundle, never by the public site.
 */

interface AuthGlobal {
  __portfolioSureshAuth?: Auth;
  __portfolioSureshAuthEmulatorConnected?: boolean;
}

const globalScope = globalThis as typeof globalThis & AuthGlobal;

export function getFirebaseAuth(): Auth {
  const runtime = getFirebaseRuntime();

  const existing = globalScope.__portfolioSureshAuth;
  if (existing !== undefined) return existing;

  const auth = getAuth(runtime.app);
  if (
    runtime.useEmulators &&
    globalScope.__portfolioSureshAuthEmulatorConnected !== true
  ) {
    connectAuthEmulator(
      auth,
      `http://${EMULATOR_HOST}:${AUTH_EMULATOR_PORT}`,
      { disableWarnings: true },
    );
    globalScope.__portfolioSureshAuthEmulatorConnected = true;
  }

  globalScope.__portfolioSureshAuth = auth;
  return auth;
}
