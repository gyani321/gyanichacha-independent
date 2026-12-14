import { afterEach, describe, expect, test, vi } from "vitest";
import { assertSafeRuntime, isSyntheticEmulatorEnvironment } from "../../functions/src/config/env";

/**
 * Cloud-safety gates (Phase 5B.1F): synthetic verification/provisioning must
 * be impossible outside the demo emulator, and emulator signals must never
 * appear in a staging/production Functions runtime.
 */
const KEYS = [
  "GCLOUD_PROJECT",
  "GCP_PROJECT",
  "FIREBASE_CONFIG_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_APP_ENV",
  "NEXT_PUBLIC_USE_FIREBASE_EMULATORS",
  "FUNCTIONS_EMULATOR",
  "FIREBASE_EMULATOR_HUB",
  "FIRESTORE_EMULATOR_HOST",
] as const;

afterEach(() => {
  vi.unstubAllEnvs();
});

function clearAll() {
  // "" would still count as "defined" for FIREBASE_EMULATOR_HUB checks, so
  // the keys must be genuinely absent.
  for (const key of KEYS) delete process.env[key];
}

describe("synthetic emulator-only gate", () => {
  test("cloud staging project can never be a synthetic environment", () => {
    clearAll();
    vi.stubEnv("GCLOUD_PROJECT", "gyanichacha-913e9");
    vi.stubEnv("FUNCTIONS_EMULATOR", "true");
    expect(isSyntheticEmulatorEnvironment()).toBe(false);
  });

  test("demo project without any emulator signal is also refused", () => {
    clearAll();
    vi.stubEnv("GCLOUD_PROJECT", "demo-gyanichacha");
    expect(isSyntheticEmulatorEnvironment()).toBe(false);
  });

  test("demo project with an emulator signal is the only synthetic environment", () => {
    clearAll();
    vi.stubEnv("GCLOUD_PROJECT", "demo-gyanichacha");
    vi.stubEnv("FUNCTIONS_EMULATOR", "true");
    expect(isSyntheticEmulatorEnvironment()).toBe(true);
  });

  test("Firestore emulator host alone counts as an emulator signal (local scripts)", () => {
    clearAll();
    vi.stubEnv("GCLOUD_PROJECT", "demo-gyanichacha");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    expect(isSyntheticEmulatorEnvironment()).toBe(true);
  });
});

describe("runtime safety", () => {
  test("staging runtime with emulator signals throws", () => {
    clearAll();
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    vi.stubEnv("FUNCTIONS_EMULATOR", "true");
    expect(() => assertSafeRuntime()).toThrow(/staging/);
  });

  test("production runtime with emulator signals throws", () => {
    clearAll();
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_USE_FIREBASE_EMULATORS", "true");
    expect(() => assertSafeRuntime()).toThrow(/production/);
  });

  test("development emulator runtime is allowed", () => {
    clearAll();
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "development");
    vi.stubEnv("FUNCTIONS_EMULATOR", "true");
    expect(() => assertSafeRuntime()).not.toThrow();
  });

  test("staging runtime without emulator signals is allowed", () => {
    clearAll();
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    expect(() => assertSafeRuntime()).not.toThrow();
  });
});
