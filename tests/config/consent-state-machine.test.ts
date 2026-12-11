import { afterEach, describe, expect, test, vi } from "vitest";
import {
  canTransition,
  computeEffectiveAccess,
  effectiveConsentStatus,
} from "../../functions/src/modules/accounts/state-machine";
import { isSyntheticEmulatorEnvironment } from "../../functions/src/config/env";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("consent state machine", () => {
  test("allows the authorized forward flow", () => {
    expect(canTransition("pending_verification", "pending_consent")).toBe(true);
    expect(canTransition("pending_consent", "granted")).toBe(true);
    expect(canTransition("granted", "withdrawn")).toBe(true);
    expect(canTransition("granted", "expired")).toBe(true);
  });

  test("allows decline from pending states only", () => {
    expect(canTransition("pending_verification", "declined")).toBe(true);
    expect(canTransition("pending_consent", "declined")).toBe(true);
    expect(canTransition("granted", "declined")).toBe(false);
  });

  test("rejects skipping verification and resurrecting terminal states", () => {
    expect(canTransition("pending_verification", "granted")).toBe(false);
    expect(canTransition("pending_consent", "pending_verification")).toBe(false);
    for (const terminal of ["declined", "withdrawn", "expired"] as const) {
      expect(canTransition(terminal, "granted")).toBe(false);
      expect(canTransition(terminal, "pending_consent")).toBe(false);
    }
  });
});

describe("synthetic emulator environment guard", () => {
  test("allows the demo project only with emulator runtime signals", () => {
    vi.stubEnv("GCLOUD_PROJECT", "demo-gyanichacha");
    vi.stubEnv("FUNCTIONS_EMULATOR", "true");
    expect(isSyntheticEmulatorEnvironment()).toBe(true);
  });

  test("refuses the live cloud project even with emulator-like signals", () => {
    vi.stubEnv("GCLOUD_PROJECT", "gyanichacha-913e9");
    vi.stubEnv("FUNCTIONS_EMULATOR", "true");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    expect(isSyntheticEmulatorEnvironment()).toBe(false);
  });
});

describe("effective access", () => {
  const base = {
    linkStatus: "active",
    consentStatus: "granted",
    consentExpiresAtMs: 2_000,
    profileStatus: "active",
    nowMs: 1_000,
  };

  test("grants only with active link + granted unexpired consent + active profile", () => {
    expect(computeEffectiveAccess(base)).toBe(true);
    expect(computeEffectiveAccess({ ...base, linkStatus: "pending" })).toBe(false);
    expect(computeEffectiveAccess({ ...base, consentStatus: "pending_consent" })).toBe(false);
    expect(computeEffectiveAccess({ ...base, consentStatus: "withdrawn" })).toBe(false);
    expect(computeEffectiveAccess({ ...base, profileStatus: "suspended" })).toBe(false);
    expect(computeEffectiveAccess({ ...base, nowMs: 2_000 })).toBe(false);
    expect(computeEffectiveAccess({ ...base, consentExpiresAtMs: null, nowMs: 9_999_999 })).toBe(
      true,
    );
  });

  test("expired display status derives from granted + past expiry", () => {
    expect(
      effectiveConsentStatus({ consentStatus: "granted", consentExpiresAtMs: 500, nowMs: 1_000 }),
    ).toBe("expired");
    expect(
      effectiveConsentStatus({ consentStatus: "granted", consentExpiresAtMs: 5_000, nowMs: 1_000 }),
    ).toBe("granted");
    expect(
      effectiveConsentStatus({ consentStatus: "withdrawn", consentExpiresAtMs: 500, nowMs: 1_000 }),
    ).toBe("withdrawn");
  });
});
