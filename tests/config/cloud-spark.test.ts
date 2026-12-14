import { afterEach, describe, expect, test, vi } from "vitest";
import { getEnvironmentBadgeKind, getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { isAppCheckDebugTokenEnabled } from "@/lib/firebase/config";
import { accountAccessState, resolveHome } from "@/lib/auth/resolve-home";
import { isActiveCloudStagingAccess } from "../../functions/src/modules/accounts/state-machine";
import {
  assertCloudToolEnvironment,
  planReferenceWrites,
  validateReferenceManifest,
  type ReferenceRecord,
} from "../../scripts/lib/cloud-reference";
import manifest from "../../scripts/data/cloud-reference-manifest.json";

const CLOUD_ENV = {
  NEXT_PUBLIC_APP_ENV: "development",
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "false",
  NEXT_PUBLIC_FIREBASE_CLOUD_DEV: "true",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "gyanichacha-913e9",
} as const;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Phase 5J capability matrix", () => {
  test("cloud Spark (5J.1): Auth available, callable ops via nextjs-api transport, Storage fail-closed", () => {
    const caps = getFirebaseCapabilities(CLOUD_ENV);
    expect(caps.mode).toBe("cloud-dev");
    expect(caps.auth).toBe(true);
    expect(caps.firestoreClient).toBe(true);
    expect(caps.backendTransport).toBe("nextjs-api");
    expect(caps.trustedBackend).toBe(true);
    expect(caps.functions).toBe(true);
    expect(caps.storage).toBe(false);
    expect(caps.cmsFunctions).toBe(true);
    expect(caps.provisioning).toBe(true);
    expect(caps.syntheticGuardianVerification).toBe(false);
    expect(caps.appCheckEnforced).toBe(false);
  });

  test("emulator keeps the full local matrix (CMS unchanged)", () => {
    const caps = getFirebaseCapabilities({
      NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-gyanichacha",
    });
    expect(caps).toMatchObject({
      functions: true,
      storage: true,
      cmsFunctions: true,
      provisioning: true,
      syntheticGuardianVerification: true,
    });
  });

  test("Phase 5J.2 environment badge derives from verified runtime config", () => {
    expect(
      getEnvironmentBadgeKind(
        getFirebaseCapabilities({
          NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
          NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-gyanichacha",
        }),
      ),
    ).toBe("emulator");
    // The reported bug: cloud Spark must never badge as emulator.
    expect(getEnvironmentBadgeKind(getFirebaseCapabilities(CLOUD_ENV))).toBe("cloud-spark");
    expect(
      getEnvironmentBadgeKind(
        getFirebaseCapabilities({ ...CLOUD_ENV, NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED: "true" }),
      ),
    ).toBe("cloud-functions");
  });

  test("deployed flags select cloud-functions transport and unlock Storage", () => {
    const caps = getFirebaseCapabilities({
      ...CLOUD_ENV,
      NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED: "true",
      NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED: "true",
    });
    expect(caps.backendTransport).toBe("cloud-functions");
    expect(caps.functions).toBe(true);
    expect(caps.storage).toBe(true);
    expect(caps.syntheticGuardianVerification).toBe(false);
  });
});

describe("Phase 5J resolver Spark states", () => {
  test("verified user without backend parks at /account (awaiting provisioning), never provisioning flows", () => {
    expect(
      resolveHome({
        authStatus: "authenticated",
        account: { provisioned: false },
        backendAvailable: false,
        intendedPath: "/onboarding",
      }),
    ).toEqual({ type: "redirect", path: "/account", reason: "awaiting-backend-provisioning" });
    expect(
      accountAccessState({
        authStatus: "authenticated",
        backendAvailable: false,
        account: { provisioned: false },
      }),
    ).toBe("awaiting-trusted-backend-provisioning");
  });

  test("backend-available default preserves emulator routing (no awaiting state)", () => {
    expect(
      resolveHome({
        authStatus: "authenticated",
        account: { provisioned: false },
      }),
    ).toMatchObject({ path: "/account", reason: "unprovisioned" });
  });

  test("unverified still wins over awaiting-backend (verify-email first)", () => {
    expect(
      resolveHome({
        authStatus: "verification-required",
        account: null,
        backendAvailable: false,
      }),
    ).toMatchObject({ path: "/verify-email", reason: "verification-required" });
  });
});

describe("cloud staging membership predicate (default-deny)", () => {
  const now = Date.parse("2026-12-13T00:00:00Z");
  const active = {
    uid: "uid-1",
    status: "active",
    emailVerified: true,
    expiresAt: { toMillis: () => now + 1000 },
  };

  test("active verified unexpired membership for the same UID passes", () => {
    expect(isActiveCloudStagingAccess(active, "uid-1", now)).toBe(true);
  });

  test("missing, suspended, unverified, expired, or foreign-UID docs deny", () => {
    expect(isActiveCloudStagingAccess(null, "uid-1", now)).toBe(false);
    expect(isActiveCloudStagingAccess({ ...active, status: "suspended" }, "uid-1", now)).toBe(false);
    expect(isActiveCloudStagingAccess({ ...active, emailVerified: false }, "uid-1", now)).toBe(false);
    expect(
      isActiveCloudStagingAccess({ ...active, expiresAt: { toMillis: () => now } }, "uid-1", now),
    ).toBe(false);
    expect(isActiveCloudStagingAccess(active, "someone-else", now)).toBe(false);
    expect(isActiveCloudStagingAccess({ ...active, expiresAt: null }, "uid-1", now)).toBe(false);
  });
});

describe("cloud reference manifest + tool guards", () => {
  const records = manifest.records as unknown as ReferenceRecord[];

  test("curated manifest validates (bounded, allowlisted, no sensitive fields)", () => {
    expect(validateReferenceManifest(records)).toEqual({ valid: true, errors: [] });
    expect(records.length).toBeLessThanOrEqual(50);
  });

  test("validator rejects user collections, duplicates, and sensitive fields", () => {
    const bad: ReferenceRecord[] = [
      { collection: "users", id: "x", data: { role: "student" } },
      { collection: "boards", id: "cbse", data: { email: "a@b.c" } },
      { collection: "boards", id: "cbse", data: { status: "published" } },
    ];
    const result = validateReferenceManifest(bad);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toMatch(/not allowlisted/);
    expect(result.errors.join(" ")).toMatch(/forbidden field/);
    expect(result.errors.join(" ")).toMatch(/Duplicate/);
  });

  test("planning is idempotent and conflicts never plan an overwrite", () => {
    const existing = new Map<string, Record<string, unknown> | null>([
      ["boards/cbse", { ...records[0]!.data }],
      ["boards/icse", { code: "changed-remotely", status: "draft" }],
    ]);
    const plan = planReferenceWrites(records.slice(0, 2), existing);
    expect(plan).toEqual([
      { key: "boards/cbse", action: "skip-identical" },
      { key: "boards/icse", action: "conflict" },
    ]);
    const fresh = planReferenceWrites(records.slice(0, 1), new Map());
    expect(fresh).toEqual([{ key: "boards/cbse", action: "create" }]);
  });

  test("environment guard rejects emulators, demo, and unknown projects", () => {
    expect(() => assertCloudToolEnvironment({}, "gyanichacha-913e9")).not.toThrow();
    expect(() =>
      assertCloudToolEnvironment({ FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" }, "gyanichacha-913e9"),
    ).toThrow(/emulator host/);
    expect(() => assertCloudToolEnvironment({}, "demo-gyanichacha")).toThrow(/demo/);
    expect(() => assertCloudToolEnvironment({}, "someone-else")).toThrow(/Allowlist/);
  });
});

describe("App Check debug-token gate", () => {
  test("debug token only in development builds, never staging/production", () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN", "true");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "development");
    expect(isAppCheckDebugTokenEnabled()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    expect(isAppCheckDebugTokenEnabled()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    expect(isAppCheckDebugTokenEnabled()).toBe(false);
  });
});
