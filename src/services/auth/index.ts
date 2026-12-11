export {
  AuthServiceError,
  getCurrentFirebaseUser,
  isPlausibleEmail,
  mapAuthError,
  MIN_PASSWORD_LENGTH,
  refreshEmailVerification,
  registerWithEmail,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutCurrentUser,
  subscribeToAuthState,
  validatePasswordPolicy,
} from "./auth-service";
export type { AuthErrorCategory, RegisterOptions, SignInOptions } from "./auth-service";
