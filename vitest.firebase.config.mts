import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Emulator-backed tests. Run through `npm run test:firebase`, which starts the
 * Firebase Emulator Suite and then invokes this config. Running this config
 * directly requires the emulators to be running on their documented ports.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/firebase/**/*.test.ts"],
    reporters: "default",
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
