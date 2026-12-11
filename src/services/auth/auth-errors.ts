/**
 * Safe, localized auth error mapping.
 *
 * Firebase error messages/codes are never shown verbatim to users: the UI
 * receives a stable category code and renders its own localized copy. In
 * particular, credential failures collapse to one generic category so the UI
 * cannot disclose whether an email belongs to an existing account.
 */

export const AUTH_ERROR_CATEGORIES = [
  "invalid-email",
  "weak-password",
  "email-already-in-use",
  "invalid-credential",
  "user-disabled",
  "too-many-requests",
  "network-request-failed",
  "popup-closed",
  "account-exists-with-different-credential",
  "operation-not-allowed",
  "cloud-auth-disabled",
  "requires-recent-login",
  "email-mismatch",
  "unknown",
] as const;

export type AuthErrorCategory = (typeof AUTH_ERROR_CATEGORIES)[number];

export class AuthServiceError extends Error {
  readonly category: AuthErrorCategory;

  constructor(category: AuthErrorCategory, message?: string) {
    super(message ?? category);
    this.name = "AuthServiceError";
    this.category = category;
  }
}

function firebaseCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "string") {
      return code;
    }
  }
  return "";
}

/** Map any thrown Firebase/client error to a safe category. */
export function mapAuthError(error: unknown): AuthServiceError {
  if (error instanceof AuthServiceError) {
    return error;
  }

  const code = firebaseCode(error);

  switch (code) {
    case "auth/invalid-email":
    case "auth/missing-email":
      return new AuthServiceError("invalid-email");
    case "auth/weak-password":
      return new AuthServiceError("weak-password");
    case "auth/email-already-in-use":
      return new AuthServiceError("email-already-in-use");
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
      // Deliberately generic: must not reveal whether the account exists.
      return new AuthServiceError("invalid-credential");
    case "auth/user-disabled":
      return new AuthServiceError("user-disabled");
    case "auth/too-many-requests":
      return new AuthServiceError("too-many-requests");
    case "auth/network-request-failed":
    case "auth/timeout":
      return new AuthServiceError("network-request-failed");
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return new AuthServiceError("popup-closed");
    case "auth/account-exists-with-different-credential":
      return new AuthServiceError("account-exists-with-different-credential");
    case "auth/operation-not-allowed":
      return new AuthServiceError("operation-not-allowed");
    case "auth/requires-recent-login":
      return new AuthServiceError("requires-recent-login");
    default:
      return new AuthServiceError("unknown");
  }
}

/** Minimum password length enforced by the client policy (UX guardrail only). */
export const MIN_PASSWORD_LENGTH = 8;

/** Returns a category when the password violates policy, otherwise null. */
export function validatePasswordPolicy(password: string): AuthErrorCategory | null {
  if (!password) {
    return "weak-password";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return "weak-password";
  }
  return null;
}

/** Lightweight client-side email shape check (server remains authoritative). */
export function isPlausibleEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
