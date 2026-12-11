import { describe, expect, test } from "vitest";
import {
  assertSafeEmulatorEnvironment,
  DEMO_PROJECT_ID,
  UnsafeEmulatorEnvironmentError,
} from "../../scripts/lib/emulator-guard";

const validEnvironment = {
  NEXT_PUBLIC_APP_ENV: "development",
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: DEMO_PROJECT_ID,
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199",
  STORAGE_EMULATOR_HOST: "http://127.0.0.1:9199",
} as const;

describe("emulator data-script guard", () => {
  test("accepts the verified demo emulator environment", () => {
    const result = assertSafeEmulatorEnvironment(validEnvironment);

    expect(result.projectId).toBe(DEMO_PROJECT_ID);
    expect(result.firestoreHost).toBe("127.0.0.1:8080");
  });

  test("refuses production environments", () => {
    expect(() =>
      assertSafeEmulatorEnvironment({ ...validEnvironment, NODE_ENV: "production" }),
    ).toThrow(UnsafeEmulatorEnvironmentError);

    expect(() =>
      assertSafeEmulatorEnvironment({ ...validEnvironment, NEXT_PUBLIC_APP_ENV: "production" }),
    ).toThrow(UnsafeEmulatorEnvironmentError);
  });

  test("refuses projects other than the demo project", () => {
    expect(() =>
      assertSafeEmulatorEnvironment({
        ...validEnvironment,
        NEXT_PUBLIC_FIREBASE_PROJECT_ID: "real-production-project",
      }),
    ).toThrow(UnsafeEmulatorEnvironmentError);
  });

  test("refuses to run without the emulator flag", () => {
    expect(() =>
      assertSafeEmulatorEnvironment({
        ...validEnvironment,
        NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "false",
      }),
    ).toThrow(UnsafeEmulatorEnvironmentError);
  });

  test("refuses cloud-dev mode (seed/reset against live project are prohibited)", () => {
    expect(() =>
      assertSafeEmulatorEnvironment({
        ...validEnvironment,
        NEXT_PUBLIC_FIREBASE_CLOUD_DEV: "true",
      }),
    ).toThrow(UnsafeEmulatorEnvironmentError);

    expect(() =>
      assertSafeEmulatorEnvironment({ ...validEnvironment, FIREBASE_CLOUD_DEV: "true" }),
    ).toThrow(UnsafeEmulatorEnvironmentError);
  });

  test("refuses missing or non-loopback emulator hosts", () => {
    expect(() =>
      assertSafeEmulatorEnvironment({
        ...validEnvironment,
        FIRESTORE_EMULATOR_HOST: undefined,
      }),
    ).toThrow(UnsafeEmulatorEnvironmentError);

    expect(() =>
      assertSafeEmulatorEnvironment({
        ...validEnvironment,
        FIRESTORE_EMULATOR_HOST: "10.0.0.5:8080",
      }),
    ).toThrow(UnsafeEmulatorEnvironmentError);
  });
});
