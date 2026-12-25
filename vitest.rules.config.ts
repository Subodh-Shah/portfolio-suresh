import { defineConfig } from "vitest/config";

// Firestore Security Rules tests. The Firestore emulator is started and torn
// down around the run by `npm run test:rules` (firebase emulators:exec), so
// this config must not reuse the app's vite.config.ts.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts"],
    // Both suites seed and clear the same emulated project database.
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
