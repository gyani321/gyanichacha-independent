import { getFirebaseMode } from "./emulators";
import type { FirebaseMode } from "@/types/firebase";

/**
 * Typed Firebase capability matrix (Phase 5J; transports added Phase 5J.1).
 *
 * This is a UX/routing aid, NOT a security control: backend authorization and
 * Firestore/Storage rules stay authoritative. Capabilities fail closed:
 * cloud Storage is only reported available in the emulator, or after a
 * verified deployment flag. Cloud *callable* operations are available in
 * every mode through the selected trusted transport:
 *
 * - `emulator-callables`: local Functions emulator (existing httpsCallable).
 * - `nextjs-api`: trusted Next.js Route Handler on Spark (Phase 5J.1) —
 *   verifies the ID token server-side and invokes the same handlers.
 * - `cloud-functions`: deployed Cloud Functions (future Blaze), selected
 *   only via `NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED=true` after verification.
 *
 * Transport never falls back silently between environments.
 */

export type FirebaseAppEnvironment = "development" | "staging" | "production";

export type BackendTransport = "emulator-callables" | "nextjs-api" | "cloud-functions";

export interface FirebaseCapabilities {
  readonly mode: FirebaseMode;
  readonly appEnv: FirebaseAppEnvironment;
  /** Selected trusted backend transport for callable operations. */
  readonly backendTransport: BackendTransport;
  /** A trusted backend (emulator callables / Next API / deployed Functions) is reachable. */
  readonly trustedBackend: boolean;
  /** Real/emulated Auth client available (configuration itself is validated lazily). */
  readonly auth: boolean;
  readonly firestoreClient: boolean;
  /** Callable operations via the selected transport (alias of `trustedBackend`). */
  readonly functions: boolean;
  /** Cloud Storage uploads/downloads (emulator or verified Blaze deployment only). */
  readonly storage: boolean;
  /** CMS operations depend on the trusted backend; mirrors `functions`. */
  readonly cmsFunctions: boolean;
  /** Trusted provisioning callables; mirrors `functions`. */
  readonly provisioning: boolean;
  /** Synthetic guardian verification fixture — emulator only, by design. */
  readonly syntheticGuardianVerification: boolean;
  /** App Check is monitored-at-most in this phase; enforcement is never on. */
  readonly appCheckEnforced: false;
}

type Env = Readonly<Record<string, string | undefined>>;

export function getFirebaseCapabilities(env: Env): FirebaseCapabilities {
  const mode = getFirebaseMode(env);
  const emulator = mode === "emulator";
  const functionsDeployed = env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED === "true";
  const storageDeployed = env.NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED === "true";

  const backendTransport: BackendTransport = emulator
    ? "emulator-callables"
    : functionsDeployed
      ? "cloud-functions"
      : "nextjs-api";
  const trustedBackend = true;

  const appEnvValue = env.NEXT_PUBLIC_APP_ENV;
  const appEnv: FirebaseAppEnvironment =
    appEnvValue === "staging" || appEnvValue === "production" ? appEnvValue : "development";

  return {
    mode,
    appEnv,
    backendTransport,
    trustedBackend,
    auth: true,
    firestoreClient: true,
    functions: trustedBackend,
    storage: emulator || storageDeployed,
    cmsFunctions: trustedBackend,
    provisioning: trustedBackend,
    syntheticGuardianVerification: emulator,
    appCheckEnforced: false,
  };
}

export type EnvironmentBadgeKind = "emulator" | "cloud-spark" | "cloud-functions";

/**
 * Verified-runtime environment badge (Phase 5J.2). Derived only from the
 * resolved mode/transport — never from display copy — so a Spark cloud
 * session can never be labelled as emulator data (or vice versa).
 */
export function getEnvironmentBadgeKind(capabilities: FirebaseCapabilities): EnvironmentBadgeKind {
  if (capabilities.mode === "emulator") return "emulator";
  if (capabilities.backendTransport === "cloud-functions") return "cloud-functions";
  return "cloud-spark";
}

/** Human-stable capability keys for UI copy and diagnostics. */
export const CAPABILITY_BLANKET = {
  functionsRequiresBlaze: "functions-require-blaze",
  storageRequiresBlaze: "storage-require-blaze",
  awaitingBackendProvisioning: "awaiting-backend-provisioning",
} as const;
