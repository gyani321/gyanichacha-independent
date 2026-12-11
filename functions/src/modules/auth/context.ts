import { onCall } from "firebase-functions/v2/https";
import { requireAuthenticated } from "../../middleware/auth";

/**
 * Returns only safe caller identity information. It intentionally omits email,
 * phone, custom claims other than the validated role, and any profile data.
 */
export const getAuthenticatedContext = onCall({ enforceAppCheck: false, cors: true }, (request) => {
  const caller = requireAuthenticated(request);

  return {
    uid: caller.uid,
    role: caller.role,
    emailVerified: caller.emailVerified,
    authTime: caller.authTime,
  };
});
