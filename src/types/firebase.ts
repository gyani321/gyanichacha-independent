/**
 * Transport-agnostic Firebase helper types.
 *
 * These types deliberately avoid importing the Firebase SDK into the domain
 * layer. Services convert Firestore timestamps into `Date` (or `null`) at the
 * boundary.
 */

export interface FirestoreTimestampLike {
  readonly seconds: number;
  readonly nanoseconds: number;
}

export type FirestoreDate = Date | null;

export type FirebaseMode = "emulator" | "cloud-dev" | "cloud";

export interface FirebaseEnvironmentInfo {
  readonly appEnv: "development" | "staging" | "production";
  readonly mode: FirebaseMode;
  readonly emulatorMode: boolean;
  readonly cloudDevMode: boolean;
  readonly projectId: string;
  readonly authEmulatorHost: string;
  readonly firestoreEmulatorHost: string;
  readonly storageEmulatorHost: string;
  readonly functionsEmulatorHost: string;
}

export type FirebaseClientConfig = {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  /** Optional: cloud-dev Auth/Firestore must not require a Storage bucket. */
  readonly storageBucket?: string;
  readonly messagingSenderId: string;
  readonly appId: string;
  readonly measurementId?: string;
};

export type CallableResponse<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: { readonly code: string; readonly message: string } };
