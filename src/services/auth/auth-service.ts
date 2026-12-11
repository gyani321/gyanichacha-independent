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
 * Authentication operations (Phase 4B.2).
 *
 * - Emulator-first: account creation and credential operations are refused
 *   outside emulator mode until the owner explicitly approves cloud testing.
 *   (Client-side refusal is a UX/dev control only — direct Firebase Auth API
 *   calls could still create cloud accounts if providers were enabled there;
 *   public launch additionally requires reviewed server/App Check controls.)
 * - Passwords and tokens are never stored manually: the Firebase SDK owns
 *   session persistence (local or session, per "remember me").
 * - No Firestore profiles or roles are created here; registration assigns no
 *   privileged claims.
 */

function assertEmulatorAuthAvailable(): void {
  if (getFirebaseMode(getFirebaseEnvRecord()) !== "emulator") {
    throw new AuthServiceError(
      "cloud-auth-disabled",
      "Authentication is available in local emulator mode only during this phase.",
    );
  }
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

/** Create an email/password account, stamp the optional display name, send verification. */
export async function registerWithEmail(
  email: string,
  password: string,
  options: RegisterOptions = {},
): Promise<User> {
  assertEmulatorAuthAvailable();
  const policy = validatePasswordPolicy(password);
  if (policy) {
    throw new AuthServiceError(policy);
  }
  try {
    await applyPersistence(options.remember ?? true);
    const credential = await createUserWithEmailAndPassword(
      getFirebaseAuth(),
      email.trim(),
      password,
    );
    const displayName = options.displayName?.trim();
    if (displayName) {
      await updateProfile(credential.user, { displayName });
    }
    await sendEmailVerification(credential.user).catch(() => undefined);
    return credential.user;
  } catch (error) {
    throw mapAuthError(error);
  }
}

export interface SignInOptions {
  readonly remember?: boolean;
}

export async function signInWithEmail(
  email: string,
  password: string,
  options: SignInOptions = {},
): Promise<User> {
  assertEmulatorAuthAvailable();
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
  assertEmulatorAuthAvailable();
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
  assertEmulatorAuthAvailable();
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
  assertEmulatorAuthAvailable();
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
