import type { CallableRequest } from "firebase-functions/v2/https";
import { isUserRole, type AuthenticatedCaller, type UserRole } from "../types/domain";
import { permissionDenied, unauthenticated } from "../utils/errors";

/**
 * Resolve and verify the caller.
 *
 * Role claims are necessary but not sufficient for relationship-scoped data.
 * Future functions must still verify ownership, parent links, teacher
 * assignments or admin scopes independently.
 */
export function requireAuthenticated(request: CallableRequest): AuthenticatedCaller {
  if (!request.auth) {
    throw unauthenticated();
  }

  const claimRole = request.auth.token.role;

  return {
    uid: request.auth.uid,
    role: isUserRole(claimRole) ? claimRole : null,
    emailVerified: request.auth.token.email_verified === true,
    authTime:
      typeof request.auth.token.auth_time === "number" ? request.auth.token.auth_time : null,
  };
}

export function requireRole(
  caller: AuthenticatedCaller,
  allowedRoles: readonly UserRole[],
): AuthenticatedCaller {
  if (caller.role === null || !allowedRoles.includes(caller.role)) {
    throw permissionDenied();
  }

  return caller;
}
