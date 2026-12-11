import { describe, expect, test } from "vitest";
import {
  isPlausibleEmail,
  mapAuthError,
  MIN_PASSWORD_LENGTH,
  validatePasswordPolicy,
} from "@/services/auth/auth-errors";

function firebaseError(code: string): Error {
  const error = new Error(code) as Error & { code: string };
  error.code = code;
  return error;
}

describe("auth error mapping", () => {
  test("credential failures collapse to one generic category (no enumeration)", () => {
    for (const code of [
      "auth/user-not-found",
      "auth/wrong-password",
      "auth/invalid-credential",
      "auth/invalid-login-credentials",
    ]) {
      expect(mapAuthError(firebaseError(code)).category).toBe("invalid-credential");
    }
  });

  test("distinct categories are preserved for actionable errors", () => {
    expect(mapAuthError(firebaseError("auth/invalid-email")).category).toBe("invalid-email");
    expect(mapAuthError(firebaseError("auth/weak-password")).category).toBe("weak-password");
    expect(mapAuthError(firebaseError("auth/email-already-in-use")).category).toBe(
      "email-already-in-use",
    );
    expect(mapAuthError(firebaseError("auth/user-disabled")).category).toBe("user-disabled");
    expect(mapAuthError(firebaseError("auth/too-many-requests")).category).toBe(
      "too-many-requests",
    );
    expect(mapAuthError(firebaseError("auth/network-request-failed")).category).toBe(
      "network-request-failed",
    );
    expect(mapAuthError(firebaseError("auth/popup-closed-by-user")).category).toBe("popup-closed");
    expect(
      mapAuthError(firebaseError("auth/account-exists-with-different-credential")).category,
    ).toBe("account-exists-with-different-credential");
    expect(mapAuthError(firebaseError("auth/operation-not-allowed")).category).toBe(
      "operation-not-allowed",
    );
  });

  test("unknown and non-error values map to unknown", () => {
    expect(mapAuthError(new Error("boom")).category).toBe("unknown");
    expect(mapAuthError("auth/invalid-email").category).toBe("unknown");
    expect(mapAuthError(undefined).category).toBe("unknown");
  });
});

describe("password policy", () => {
  test("rejects empty and too-short passwords, accepts the minimum length", () => {
    expect(validatePasswordPolicy("")).toBe("weak-password");
    expect(validatePasswordPolicy("short7!")).toBe("weak-password");
    expect(validatePasswordPolicy("a".repeat(MIN_PASSWORD_LENGTH))).toBeNull();
    expect(validatePasswordPolicy("correct-horse-9")).toBeNull();
  });
});

describe("email plausibility", () => {
  test("accepts ordinary addresses and rejects malformed ones", () => {
    expect(isPlausibleEmail("adult.tester@example.com")).toBe(true);
    expect(isPlausibleEmail("a@b.co")).toBe(true);
    expect(isPlausibleEmail("not-an-email")).toBe(false);
    expect(isPlausibleEmail("missing@dot")).toBe(false);
    expect(isPlausibleEmail("spaces in@address.com")).toBe(false);
    expect(isPlausibleEmail("")).toBe(false);
  });
});
