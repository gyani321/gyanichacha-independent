import type { FirebaseEnvironmentInfo, FirebaseMode } from "@/types/firebase";

/**
 * Local emulator topology. Keep these values aligned with `firebase.json`.
 * Emulator hosts are bound to loopback for local development.
 */
export const DEMO_PROJECT_ID = "demo-gyanichacha";
/** The owner's live Spark project; only reachable in explicit cloud-dev (or staging/production). */
export const CLOUD_DEV_PROJECT_ID = "gyanichacha-913e9";
export const EMULATOR_HOST = "127.0.0.1";

export const EMULATOR_PORTS = {
  auth: 9099,
  firestore: 8080,
  functions: 5001,
  storage: 9199,
  ui: 4000,
} as const;

/**
 * Single Functions region for emulator, client and future deployment
 * (Phase 5J). `asia-south1` (Mumbai) co-locates with the Firestore database;
 * it is a Gen2 Tier-2 pricing region (see docs/FIREBASE_SPARK_INTEGRATION.md).
 * Keep in lockstep with `setGlobalOptions` in `functions/src/index.ts` and
 * the emulator test/script constants. Changing it is a one-constant reviewed
 * change before deploy.
 */
export const FUNCTIONS_REGION = "asia-south1";
export const CLOUD_FUNCTIONS_DEPLOY_REGION = FUNCTIONS_REGION;

type Env = Readonly<Record<string, string | undefined>>;

export function isEmulatorMode(env: Env = process.env): boolean {
  return env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
}

/**
 * Explicit opt-in to the live Spark project for local development.
 * Emulator mode remains the default; cloud-dev never engages from APP_ENV alone.
 */
export function isCloudDevMode(env: Env = process.env): boolean {
  return env.NEXT_PUBLIC_FIREBASE_CLOUD_DEV === "true";
}

/** Pure mode resolution. Conflict validation lives in `config.ts`. */
export function getFirebaseMode(env: Env = process.env): FirebaseMode {
  if (isEmulatorMode(env)) {
    return "emulator";
  }
  if (isCloudDevMode(env)) {
    return "cloud-dev";
  }
  return "cloud";
}

export function getAppEnvironment(
  env: Env = process.env,
): "development" | "staging" | "production" {
  const value = env.NEXT_PUBLIC_APP_ENV;

  if (value === "production" || value === "staging") {
    return value;
  }

  return "development";
}

export function getEmulatorProjectId(env: Env = process.env): string {
  return env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? DEMO_PROJECT_ID;
}

export function getFirebaseEnvironmentInfo(env: Env = process.env): FirebaseEnvironmentInfo {
  return {
    appEnv: getAppEnvironment(env),
    mode: getFirebaseMode(env),
    emulatorMode: isEmulatorMode(env),
    cloudDevMode: isCloudDevMode(env),
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? DEMO_PROJECT_ID,
    authEmulatorHost: `http://${EMULATOR_HOST}:${EMULATOR_PORTS.auth}`,
    firestoreEmulatorHost: `${EMULATOR_HOST}:${EMULATOR_PORTS.firestore}`,
    storageEmulatorHost: `${EMULATOR_HOST}:${EMULATOR_PORTS.storage}`,
    functionsEmulatorHost: `${EMULATOR_HOST}:${EMULATOR_PORTS.functions}`,
  };
}

/**
 * Emulator mode must never be enabled for a production deployment. Build-time
 * commands such as `next build` set NODE_ENV=production, so the decision is
 * based on the explicit application environment instead.
 */
export function assertEmulatorEnvironmentIsSafe(env: Env = process.env): void {
  if (!isEmulatorMode(env)) {
    return;
  }

  if (getAppEnvironment(env) === "production") {
    throw new Error(
      "Firebase emulator mode is enabled while NEXT_PUBLIC_APP_ENV=production. " +
        "Disable NEXT_PUBLIC_USE_FIREBASE_EMULATORS before deploying.",
    );
  }

  if (getAppEnvironment(env) === "staging") {
    throw new Error(
      "Firebase emulator mode is enabled while NEXT_PUBLIC_APP_ENV=staging. " +
        "Staging must use the explicit cloud-staging configuration (project " +
        `${CLOUD_DEV_PROJECT_ID}); emulator mode is local development only.`,
    );
  }

  const projectId = getEmulatorProjectId(env);

  if (projectId !== DEMO_PROJECT_ID) {
    throw new Error(
      `Firebase emulator mode only supports the demo project "${DEMO_PROJECT_ID}". ` +
        `Received "${projectId}".`,
    );
  }
}
