import type { FirebaseClientConfig } from "@/types/firebase";
import { FirebaseConfigurationError } from "@/lib/errors";
import {
  assertEmulatorEnvironmentIsSafe,
  CLOUD_DEV_PROJECT_ID,
  DEMO_PROJECT_ID,
  getAppEnvironment,
  getFirebaseMode,
  isCloudDevMode,
  isEmulatorMode,
} from "./emulators";

const REQUIRED_CLOUD_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
] as const;

const REQUIRED_PRODUCTION_KEYS = [
  ...REQUIRED_CLOUD_KEYS,
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
] as const;

type EnvRecord = Readonly<Record<string, string | undefined>>;

/**
 * Read every variable with a static `process.env.KEY` access. Dynamic
 * `process.env[key]` lookups and passing the whole `process.env` object
 * defeat the bundler's compile-time inlining of NEXT_PUBLIC_* values in
 * browser chunks (Turbopack replaces static accesses only), which would
 * silently empty the client configuration in cloud-dev mode.
 */
/** Env record built from static accesses; safe to pass to mode helpers in browser code. */
export function getFirebaseEnvRecord(): EnvRecord {
  return readEnv();
}

function readEnv(): EnvRecord {
  return {
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_USE_FIREBASE_EMULATORS: process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS,
    NEXT_PUBLIC_FIREBASE_CLOUD_DEV: process.env.NEXT_PUBLIC_FIREBASE_CLOUD_DEV,
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED: process.env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED,
    NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED,
    NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY: process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY,
    NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN:
      process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN,
  };
}

function missingKeys(env: EnvRecord, keys: readonly string[]): string[] {
  return keys.filter((key) => {
    const value = env[key];
    return value === undefined || value.trim() === "";
  });
}

function readRequired(env: EnvRecord, keys: readonly string[]): void {
  const missing = missingKeys(env, keys);
  if (missing.length > 0) {
    throw new FirebaseConfigurationError(
      `Firebase client configuration is incomplete. Missing: ${missing.join(", ")}. ` +
        "Provide the values for the target environment or enable the local emulator configuration.",
    );
  }
}

/**
 * Resolve the Firebase web configuration lazily.
 *
 * Nothing is read at module load. This keeps `next build` and server rendering
 * independent of a live Firebase project. Exactly one mode is ever selected:
 *
 * - `emulator` (default): `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, demo
 *   project only, synthetic values, never touches the cloud.
 * - `cloud-dev`: explicit `NEXT_PUBLIC_FIREBASE_CLOUD_DEV=true` plus
 *   `NEXT_PUBLIC_APP_ENV=development`, locked to the owner's Spark project.
 *   A Storage bucket is NOT required; Analytics is never initialized here.
 * - `cloud`: staging/production only, all six core values required.
 *
 * There is no fallback between modes: conflicting flags or a wrong project
 * fail loudly instead of silently pointing at another backend.
 */
export function getFirebaseClientConfig(): FirebaseClientConfig {
  const env = readEnv();
  assertEmulatorEnvironmentIsSafe(env);

  const emulatorMode = isEmulatorMode(env);
  const cloudDevMode = isCloudDevMode(env);

  if (emulatorMode && cloudDevMode) {
    throw new FirebaseConfigurationError(
      "Conflicting Firebase modes: NEXT_PUBLIC_USE_FIREBASE_EMULATORS and " +
        "NEXT_PUBLIC_FIREBASE_CLOUD_DEV are both true. Select exactly one mode " +
        "(emulator credentials must never be used against live resources).",
    );
  }

  const mode = getFirebaseMode(env);

  if (mode === "emulator") {
    const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? DEMO_PROJECT_ID;

    if (projectId !== DEMO_PROJECT_ID) {
      throw new FirebaseConfigurationError(
        `Emulator mode only supports the "${DEMO_PROJECT_ID}" project.`,
      );
    }

    return {
      apiKey: "demo-api-key",
      authDomain: `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: `${projectId}.appspot.com`,
      messagingSenderId: "000000000000",
      appId: "1:000000000000:web:gyanichacha-demo",
      measurementId: undefined,
    };
  }

  if (mode === "cloud-dev") {
    if (getAppEnvironment(env) !== "development") {
      throw new FirebaseConfigurationError(
        "Cloud-dev mode requires NEXT_PUBLIC_APP_ENV=development. " +
          "Use the staging/production configuration for deployed environments.",
      );
    }

    readRequired(env, REQUIRED_CLOUD_KEYS);

    const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID as string;
    if (projectId !== CLOUD_DEV_PROJECT_ID) {
      throw new FirebaseConfigurationError(
        `Cloud-dev mode only supports the "${CLOUD_DEV_PROJECT_ID}" project. Received "${projectId}".`,
      );
    }

    return {
      apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY as string,
      authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN as string,
      projectId,
      // Optional in cloud-dev: Auth/Firestore must initialize without a bucket.
      storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || undefined,
      messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID as string,
      appId: env.NEXT_PUBLIC_FIREBASE_APP_ID as string,
      // Preserved when present; collection stays disabled pending privacy review.
      measurementId: env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || undefined,
    };
  }

  // cloud (staging/production)
  readRequired(env, REQUIRED_PRODUCTION_KEYS);

  const appEnv = getAppEnvironment(env);
  if (appEnv === "development") {
    throw new FirebaseConfigurationError(
      "NEXT_PUBLIC_APP_ENV is development but neither emulator mode nor cloud-dev mode is enabled. " +
        "Use `npm run dev:local` (emulator) or `npm run dev:cloud` (explicit cloud-dev) instead of " +
        "pointing a default development server at a cloud project.",
    );
  }

  if (env.NEXT_PUBLIC_FIREBASE_PROJECT_ID === DEMO_PROJECT_ID) {
    throw new FirebaseConfigurationError(
      `The demo project "${DEMO_PROJECT_ID}" must never be used outside emulator mode.`,
    );
  }

  // Environment architecture (Phase 5B.1F): staging is locked to the current
  // cloud project; production must use a separate future project so staging
  // data/identities can never be promoted by accident.
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID as string;
  if (appEnv === "staging" && projectId !== CLOUD_DEV_PROJECT_ID) {
    throw new FirebaseConfigurationError(
      `Staging mode only supports the "${CLOUD_DEV_PROJECT_ID}" project. Received "${projectId}".`,
    );
  }
  if (appEnv === "production" && projectId === CLOUD_DEV_PROJECT_ID) {
    throw new FirebaseConfigurationError(
      `Production mode must not use the staging project "${CLOUD_DEV_PROJECT_ID}". ` +
        "Configure the separate production Firebase project first.",
    );
  }

  return {
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY as string,
    authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN as string,
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID as string,
    storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET as string,
    messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID as string,
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID as string,
    measurementId: env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || undefined,
  };
}

export function getAppCheckSiteKey(): string | undefined {
  const siteKey = process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY;
  return siteKey === undefined || siteKey.trim() === "" ? undefined : siteKey;
}

export function isAppCheckDebugTokenEnabled(): boolean {
  // Phase 5J hardening: the debug provider may only ever be enabled by a
  // development (local/cloud-dev) build. A stray flag in a staging/production
  // build must not mint debug tokens in a public deployment.
  return (
    process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN === "true" &&
    getAppEnvironment() === "development"
  );
}
