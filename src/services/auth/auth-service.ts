import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import { getFirebaseMode } from "@/lib/firebase/emulators";
import { AuthServiceError, mapAuthError, validatePasswordPolicy } from "./auth-errors";
import { subscribeToAuthState as subscribeRaw } from "./auth-state";

export { mapAuthError, AuthServiceError } from "./auth-errors";
export type { AuthErrorCategory } from "./auth-errors";
export { isPlausibleEmail, MIN_PASSWORD_LENGTH, validatePasswordPolicy } from "./auth-errors";

/**
 * Authentication operations (Phase 4B.2; real-cloud enabled Phase 5J).
 *
 * - Emulator mode: synthetic adult test accounts.
 * - Cloud Spark (`dev:cloud`, project-locked `gyanichacha-913e9`): real
 *   Firebase Auth for owner-approved adult test identities only. The UI
 *   eligibility gate (adult/parent self-declaration) is NOT proof of age and
 *   NOT a launch control — direct Auth API sign-ups remain possible if
 *   providers are enabled in the Console, so Console configuration must keep
 *   public child registration closed (see docs/FIREBASE_SPARK_INTEGRATION.md).
 * - Configuration failures fail closed in `getFirebaseClientConfig()`.
 * - Passwords and tokens are never stored manually: the Firebase SDK owns
 *   session persistence (local or session, per "remember me").
 * - No Firestore profiles or roles are created here; registration assigns no
 *   privileged claims. Cloud-signed-in users are Auth identities only until
 *   trusted backend provisioning runs (Blaze) — see the account hub.
 */

function assertAuthAvailable(): void {
  // All resolved modes (emulator / cloud-dev / cloud) may use Auth; mode and
  // project locks are enforced by getFirebaseClientConfig. Kept as an
  // explicit seam so future mode restrictions have one place to live.
  void getFirebaseMode(getFirebaseEnvRecord());
}

async function applyPersistence(remember: boolean): Promise<void> {
  await setPersistence(
    getFirebaseAuth(),
    remember ? browserLocalPersistence : browserSessionPersistence,
  );
}

export interface RegisterOptions {
  readonly remember?: boolean;
  readonly displayName?: string;
}

export interface RegisterResult {
  readonly user: User;
  /** Phase 5J.5: false when the verification email could not be sent — the
   * caller must surface this (verify page offers resend) instead of silently
   * pretending the email was sent. */
  readonly verificationSent: boolean;
}

/** Create an email/password account, stamp the optional display name, send verification. */
export async function registerWithEmail(
  email: string,
  password: string,
  options: RegisterOptions = {},
): Promise<RegisterResult> {
  assertAuthAvailable();
  const policy = validatePasswordPolicy(password);
  if (policy) {
    throw new AuthServiceError(policy);
  }
  let credential;
  try {
    await applyPersistence(options.remember ?? true);
    credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
  } catch (error) {
    throw mapAuthError(error);
  }
  const displayName = options.displayName?.trim();
  if (displayName) {
    try {
      await updateProfile(credential.user, { displayName });
    } catch {
      // Display name is cosmetic; never fail registration for it.
    }
  }
  // Phase 5J.5 fix: verification-send failures are surfaced to the caller
  // (previously swallowed, leaving users waiting for an email that never
  // arrived). The account exists either way; /verify-email can resend.
  let verificationSent = true;
  try {
    await sendEmailVerification(credential.user);
  } catch {
    verificationSent = false;
  }
  return { user: credential.user, verificationSent };
}

export interface SignInOptions {
  readonly remember?: boolean;
}

export async function signInWithEmail(
  email: string,
  password: string,
  options: SignInOptions = {},
): Promise<User> {
  assertAuthAvailable();
  try {
    await applyPersistence(options.remember ?? true);
    const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
    return credential.user;
  } catch (error) {
    throw mapAuthError(error);
  }
}

/** Google sign-in via popup (emulator supports a fake Google account flow). */
export async function signInWithGoogle(options: SignInOptions = {}): Promise<User> {
  assertAuthAvailable();
  try {
    await applyPersistence(options.remember ?? true);
    const credential = await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
    return credential.user;
  } catch (error) {
    throw mapAuthError(error);
  }
}

export async function signOutCurrentUser(): Promise<void> {
  try {
    await signOut(getFirebaseAuth());
  } catch (error) {
    throw mapAuthError(error);
  }
}

/** Resend the verification email to the current user. Caller enforces cooldown. */
export async function resendVerificationEmail(): Promise<void> {
  assertAuthAvailable();
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new AuthServiceError("unknown", "No signed-in user to verify.");
  }
  try {
    await sendEmailVerification(user);
  } catch (error) {
    throw mapAuthError(error);
  }
}

/** Reload the current user from the server and report verification status. */
export async function refreshEmailVerification(): Promise<boolean> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    return false;
  }
  try {
    await user.reload();
  } catch (error) {
    throw mapAuthError(error);
  }
  return getFirebaseAuth().currentUser?.emailVerified ?? false;
}

/**
 * Password reset request. Resolves generically even when the account does
 * not exist (anti-enumeration): the caller always shows the same confirmation.
 */
export async function sendPasswordReset(email: string): Promise<void> {
  assertAuthAvailable();
  try {
    await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
  } catch (error) {
    const mapped = mapAuthError(error);
    if (mapped.category === "invalid-credential") {
      return; // user-not-found: pretend success.
    }
    throw mapped;
  }
}

export function getCurrentFirebaseUser(): User | null {
  return getFirebaseAuth().currentUser;
}

export function subscribeToAuthState(
  listener: (user: User | null) => void,
  onError?: (error: Error) => void,
): () => void {
  return subscribeRaw(listener, onError);
}
