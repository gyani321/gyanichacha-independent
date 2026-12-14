import { afterEach, describe, expect, test, vi } from "vitest";
import { getFirebaseClientConfig } from "@/lib/firebase/config";
import { CLOUD_DEV_PROJECT_ID, getFirebaseMode } from "@/lib/firebase/emulators";

const CLOUD_ENV = {
  NEXT_PUBLIC_APP_ENV: "development",
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "false",
  NEXT_PUBLIC_FIREBASE_CLOUD_DEV: "true",
  NEXT_PUBLIC_FIREBASE_API_KEY: "test-api-key",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: `${CLOUD_DEV_PROJECT_ID}.firebaseapp.com`,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: CLOUD_DEV_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "976320644909",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:976320644909:web:baa10374184c15165cb5a4",
} as const;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("firebase mode resolution", () => {
  test("emulator is the mode when emulators are enabled", () => {
    expect(getFirebaseMode({ NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true" })).toBe("emulator");
    expect(getFirebaseMode({})).toBe("cloud");
    expect(getFirebaseMode({ NEXT_PUBLIC_FIREBASE_CLOUD_DEV: "true" })).toBe("cloud-dev");
  });

  test("cloud-dev resolves without a Storage bucket and preserves measurementId", () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID", "G-TEST123");
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "");

    const config = getFirebaseClientConfig();

    expect(config.projectId).toBe(CLOUD_DEV_PROJECT_ID);
    expect(config.storageBucket).toBeUndefined();
    expect(config.measurementId).toBe("G-TEST123");
  });

  test("conflicting emulator + cloud-dev flags are rejected", () => {
    vi.stubEnv("NEXT_PUBLIC_USE_FIREBASE_EMULATORS", "true");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "true");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo-gyanichacha");

    expect(() => getFirebaseClientConfig()).toThrow(/Conflicting Firebase modes/);
  });

  test("cloud-dev with a foreign project is rejected", () => {
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "someone-elses-project");

    expect(() => getFirebaseClientConfig()).toThrow(/Cloud-dev mode only supports/);
  });

  test("default development without any mode flag is rejected (no silent cloud targeting)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_USE_FIREBASE_EMULATORS", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "false");
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      if (key !== "NEXT_PUBLIC_FIREBASE_CLOUD_DEV") {
        vi.stubEnv(key, value);
      }
    }
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "gyanichacha-913e9.firebasestorage.app");

    expect(() => getFirebaseClientConfig()).toThrow(/neither emulator mode nor cloud-dev/);
  });

  test("production still requires the Storage bucket value", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_USE_FIREBASE_EMULATORS", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "false");
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      if (key !== "NEXT_PUBLIC_FIREBASE_CLOUD_DEV" && key !== "NEXT_PUBLIC_APP_ENV") {
        vi.stubEnv(key, value);
      }
    }
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "");

    expect(() => getFirebaseClientConfig()).toThrow(/NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET/);
  });

  // Phase 5B.1F environment architecture: local demo vs cloud staging are
  // locked, and a future production project must be separate from staging.
  test("staging resolves only for the staging project with complete config", () => {
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "gyanichacha-913e9.firebasestorage.app");

    expect(getFirebaseClientConfig().projectId).toBe(CLOUD_DEV_PROJECT_ID);
  });

  test("staging with a foreign project is rejected (fail closed)", () => {
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "someone-elses-project");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "someone-elses-project.appspot.com");

    expect(() => getFirebaseClientConfig()).toThrow(/Staging mode only supports/);
  });

  test("production must not target the staging project", () => {
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "gyanichacha-913e9.firebasestorage.app");

    expect(() => getFirebaseClientConfig()).toThrow(/must not use the staging project/);
  });

  test("production resolves for a separate non-demo project", () => {
    for (const [key, value] of Object.entries(CLOUD_ENV)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "gyanichacha-prod-future");
    vi.stubEnv(
      "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
      "gyanichacha-prod-future.firebasestorage.app",
    );

    expect(getFirebaseClientConfig().projectId).toBe("gyanichacha-prod-future");
  });

  test("emulator mode under a staging environment is rejected (no mixed modes)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    vi.stubEnv("NEXT_PUBLIC_USE_FIREBASE_EMULATORS", "true");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo-gyanichacha");

    expect(() => getFirebaseClientConfig()).toThrow(/staging.*emulator|emulator.*staging/i);
  });

  test("missing cloud configuration fails closed with named keys", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    vi.stubEnv("NEXT_PUBLIC_USE_FIREBASE_EMULATORS", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_CLOUD_DEV", "false");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", CLOUD_DEV_PROJECT_ID);
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "");

    expect(() => getFirebaseClientConfig()).toThrow(/NEXT_PUBLIC_FIREBASE_API_KEY/);
  });
});
