import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";

import {
  EMULATOR_HOST,
  getFirebaseRuntime,
} from "./firebase";

const STORAGE_EMULATOR_PORT = 9199;

interface StorageGlobal {
  __portfolioSureshStorage?: FirebaseStorage;
  __portfolioSureshStorageEmulatorConnected?: boolean;
}

const globalScope = globalThis as typeof globalThis & StorageGlobal;

/** Initializes Storage only when the lazy admin bundle requests an upload. */
export function getFirebaseStorage(): FirebaseStorage {
  const runtime = getFirebaseRuntime();
  const existing = globalScope.__portfolioSureshStorage;
  if (existing !== undefined) return existing;

  const storage = getStorage(runtime.app);
  if (
    runtime.useEmulators &&
    globalScope.__portfolioSureshStorageEmulatorConnected !== true
  ) {
    connectStorageEmulator(storage, EMULATOR_HOST, STORAGE_EMULATOR_PORT);
    globalScope.__portfolioSureshStorageEmulatorConnected = true;
  }

  globalScope.__portfolioSureshStorage = storage;
  return storage;
}
