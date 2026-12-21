import { describe, expect, test } from "vitest";
import { BackendCallableError, backendErrorFromBody } from "@/lib/firebase/callable-transport";
import {
  FixedWindowRateLimiter,
  PUBLIC_CALLABLES,
  SPARK_ALLOWED_CALLABLES,
  SPARK_DENIED_CALLABLES,
  STORAGE_DEPENDENT_CALLABLES,
  assertBackendEnvironment,
  classifyAuthFailure,
  credentialMechanism,
  httpStatusForCallableStatus,
  isSparkAllowedCallable,
  isValidCallableName,
  parseBearerToken,
} from "@/server/backend-guard";
import { accountAccessState, resolveHome } from "@/lib/auth/resolve-home";

describe("Phase 5J.1 transport error mapping", () => {
  test("server error bodies map to functions/<status> codes", () => {
    const err = backendErrorFromBody(
      { error: { status: "permission-denied", message: "Nope." } },
      403,
    );
    expect(err).toBeInstanceOf(BackendCallableError);
    expect(err.code).toBe("functions/permission-denied");
    expect(err.message).toBe("Nope.");
  });

  test("bare HTTP statuses map sensibly when body has no status", () => {
    expect(backendErrorFromBody(null, 401).code).toBe("functions/unauthenticated");
    expect(backendErrorFromBody(null, 403).code).toBe("functions/permission-denied");
    expect(backendErrorFromBody(null, 404).code).toBe("functions/not-found");
    expect(backendErrorFromBody(null, 429).code).toBe("functions/resource-exhausted");
    expect(backendErrorFromBody(null, 500).code).toBe("functions/internal");
  });
});

describe("backend route guards (pure)", () => {
  test("bearer parsing accepts only Bearer tokens", () => {
    expect(parseBearerToken("Bearer abc.def")).toBe("abc.def");
    expect(parseBearerToken("bearer  xyz ")).toBe("xyz");
    expect(parseBearerToken(null)).toBeNull();
    expect(parseBearerToken("Basic abc")).toBeNull();
    expect(parseBearerToken("Bearer ")).toBeNull();
  });

  test("callable names are strict identifiers", () => {
    expect(isValidCallableName("getMyAccount")).toBe(true);
    expect(isValidCallableName("../healthCheck")).toBe(false);
    expect(isValidCallableName("a/b")).toBe(false);
    expect(isValidCallableName("")).toBe(false);
  });

  test("storage-dependent set + public set classification", () => {
    expect(STORAGE_DEPENDENT_CALLABLES.has("createUploadIntent")).toBe(true);
    expect(STORAGE_DEPENDENT_CALLABLES.has("finalizeAsset")).toBe(true);
    expect(STORAGE_DEPENDENT_CALLABLES.has("publishRevision")).toBe(false);
    expect(PUBLIC_CALLABLES.has("healthCheck")).toBe(true);
    expect(PUBLIC_CALLABLES.has("getMyAccount")).toBe(false);
  });

  test("explicit allowlist: 130 allowed, storage+denied disjoint, synthetic/guardian never allowed", () => {
    expect(SPARK_ALLOWED_CALLABLES.size).toBe(130);
    for (const op of ["getPublishingAccess","setPublishingAccess","reportContent","contentModeration","manageAssessment","studentBilling", "billingAdmin", "getMembership", "membershipAdmin", "configureMembership"])
      expect(isSparkAllowedCallable(op)).toBe(true);
    expect(isSparkAllowedCallable("manageContentDraft")).toBe(true);
    expect(isSparkAllowedCallable("getOnboardingCatalogue")).toBe(true);
    expect(isSparkAllowedCallable("getLearningResource")).toBe(true);
    expect(isSparkAllowedCallable("updateLearningProgress")).toBe(true);
    for (const name of SPARK_ALLOWED_CALLABLES) {
      expect(STORAGE_DEPENDENT_CALLABLES.has(name)).toBe(false);
      expect(SPARK_DENIED_CALLABLES.has(name)).toBe(false);
      expect(isSparkAllowedCallable(name)).toBe(true);
    }
    expect(isSparkAllowedCallable("syntheticVerifyGuardian")).toBe(false);
    expect(isSparkAllowedCallable("createGuardianLearnerProfile")).toBe(false);
    expect(isSparkAllowedCallable("grantLearnerConsent")).toBe(false);
    expect(isSparkAllowedCallable("getGuardianDashboard")).toBe(false);
    expect(isSparkAllowedCallable("getMyAccount")).toBe(true);
    expect(isSparkAllowedCallable("notACallable")).toBe(false);
    // Storage-dependent names pass the allowlist gate but are denied by
    // the separate storage check on Spark (see route).
    expect(isSparkAllowedCallable("createUploadIntent")).toBe(true);
  });

  test("callable status → HTTP status mapping", () => {
    expect(httpStatusForCallableStatus("unauthenticated")).toBe(401);
    expect(httpStatusForCallableStatus("permission-denied")).toBe(403);
    expect(httpStatusForCallableStatus("failed-precondition")).toBe(400);
    expect(httpStatusForCallableStatus("already-exists")).toBe(409);
    expect(httpStatusForCallableStatus("internal")).toBe(500);
  });

  test("rate limiter allows up to the bound then throttles within the window", () => {
    let now = 0;
    const limiter = new FixedWindowRateLimiter(2, () => now);
    expect(limiter.check("client")).toBe(true);
    expect(limiter.check("client")).toBe(true);
    expect(limiter.check("client")).toBe(false);
    expect(limiter.check("other")).toBe(true);
    now = 60_000;
    expect(limiter.check("client")).toBe(true);
  });

  test("environment pin: spark requires allowlisted project and no emulator vars", () => {
    expect(() => assertBackendEnvironment({}, "gyanichacha-913e9", "cloud-dev")).not.toThrow();
    expect(() =>
      assertBackendEnvironment(
        { FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" },
        "gyanichacha-913e9",
        "cloud-dev",
      ),
    ).toThrow(/emulator variables/);
    expect(() => assertBackendEnvironment({}, "other-project", "cloud-dev")).toThrow(/pinned/);
    expect(() => assertBackendEnvironment({}, "demo-gyanichacha", "emulator")).not.toThrow();
    expect(() => assertBackendEnvironment({}, "gyanichacha-913e9", "emulator")).toThrow(
      /demo project/,
    );
  });
});

describe("Phase 6.1 auth failure classification", () => {
  const err = (message: string, code?: string) =>
    Object.assign(new Error(message), code ? { code } : {});

  test("invalid/expired user tokens stay unauthenticated", () => {
    expect(classifyAuthFailure(err("expired", "auth/id-token-expired"))).toMatchObject({
      stage: "token-verify",
      clientStatus: "unauthenticated",
    });
    expect(classifyAuthFailure(err("bad token", "auth/argument-error"))).toMatchObject({
      stage: "token-verify",
      clientStatus: "unauthenticated",
    });
    expect(classifyAuthFailure(err("Token has been revoked"))).toMatchObject({
      stage: "token-verify",
      clientStatus: "unauthenticated",
    });
  });

  test("credential/IAM failures are operational (internal), distinguishable in logs", () => {
    expect(
      classifyAuthFailure(err("Failed to parse service account key file", "auth/internal-error")),
    ).toMatchObject({ stage: "credential", clientStatus: "internal" });
    expect(classifyAuthFailure(err("Unable to detect a Project Id"))).toMatchObject({
      stage: "credential",
      clientStatus: "internal",
    });
    expect(
      classifyAuthFailure(err("403 PERMISSION_DENIED for iam.serviceAccounts.getAccessToken")),
    ).toMatchObject({ stage: "credential", clientStatus: "internal" });
  });

  test("configuration failures are internal admin-init stage", () => {
    const configErr = new Error("Firebase client configuration is incomplete");
    configErr.name = "FirebaseConfigurationError";
    expect(classifyAuthFailure(configErr)).toMatchObject({
      stage: "admin-init",
      clientStatus: "internal",
    });
    expect(
      classifyAuthFailure(err('Spark backend is pinned to gyanichacha-913e9, got "x"')),
    ).toMatchObject({ clientStatus: "internal" });
  });

  test("credential mechanism labels expose no contents", () => {
    expect(credentialMechanism({ NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true" })).toBe("emulator");
    expect(credentialMechanism({ FIREBASE_ADMIN_CLIENT_EMAIL: "x@y" })).toBe("env-service-account");
    expect(credentialMechanism({ GOOGLE_APPLICATION_CREDENTIALS: "/etc/secrets/sa.json" })).toBe(
      "application-default-file",
    );
    expect(credentialMechanism({})).toBe("application-default-ambient");
  });
});

describe("resolver awaiting-membership state", () => {
  test("getMyAccount awaiting reason parks at /account, distinct from unprovisioned", () => {
    expect(
      resolveHome({
        authStatus: "authenticated",
        account: { provisioned: false, reason: "awaiting-backend-provisioning" },
      }),
    ).toEqual({ type: "redirect", path: "/account", reason: "awaiting-backend-provisioning" });
    expect(
      accountAccessState({
        authStatus: "authenticated",
        account: { provisioned: false, reason: "awaiting-backend-provisioning" },
      }),
    ).toBe("awaiting-trusted-backend-provisioning");
  });
});
