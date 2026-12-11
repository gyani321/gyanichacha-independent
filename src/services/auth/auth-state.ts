import { onAuthStateChanged, type Unsubscribe, type User } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";

/**
 * Raw auth-state subscription, kept separate from credential operations so
 * the provider can subscribe without importing sign-in flows.
 */
export function subscribeToAuthState(
  listener: (user: User | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onAuthStateChanged(getFirebaseAuth(), listener, onError);
}
