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
    // Bounded slow-path allowances (Phase 5B.1E, measured on this
    // workstation): setup registers/signs-in several synthetic users, and a
    // few multi-call consent/onboarding tests legitimately exceed 30s.
    // Assertions and per-call timeouts are unchanged; see KNOWN_ISSUES #38.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
    globalSetup: ["./tests/firebase/global-setup.ts"],
  },
});
