import { HttpsError } from "firebase-functions/v2/https";

/** Stable, client-safe error helpers for callable functions. */

export function invalidArgument(message = "The request is invalid."): HttpsError {
  return new HttpsError("invalid-argument", message);
}

export function unauthenticated(message = "Authentication is required."): HttpsError {
  return new HttpsError("unauthenticated", message);
}

export function permissionDenied(
  message = "You are not allowed to perform this action.",
): HttpsError {
  return new HttpsError("permission-denied", message);
}

export function notFound(message = "The requested resource was not found."): HttpsError {
  return new HttpsError("not-found", message);
}

/**
 * Convert unknown failures into a safe HttpsError. Internal details stay in
 * server logs and are never returned to the caller.
 */
export function toSafeHttpsError(error: unknown): HttpsError {
  if (error instanceof HttpsError) {
    return error;
  }

  return new HttpsError("internal", "An unexpected error occurred.");
}
