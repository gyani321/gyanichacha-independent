/** Runtime and environment introspection for Cloud Functions. */

export type FunctionsEnvironment = "development" | "staging" | "production";

export function isEmulator(): boolean {
  return (
    process.env.FUNCTIONS_EMULATOR === "true" ||
    process.env.FIREBASE_EMULATOR_HUB !== undefined ||
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true"
  );
}

export function getFunctionsEnvironment(): FunctionsEnvironment {
  const value = process.env.NEXT_PUBLIC_APP_ENV;

  if (value === "production" || value === "staging") {
    return value;
  }

  return "development";
}

export function getProjectId(): string {
  const projectId =
    process.env.GCLOUD_PROJECT ??
    process.env.GCP_PROJECT ??
    process.env.FIREBASE_CONFIG_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  return projectId ?? "demo-gyanichacha";
}

/**
 * Reject an obviously unsafe emulator/runtime combination. Production
 * deployments must not have the emulator flag enabled.
 */
export function assertSafeRuntime(): void {
  const environment = getFunctionsEnvironment();
  if ((environment === "production" || environment === "staging") && isEmulator()) {
    throw new Error(
      `Emulator mode is enabled in a ${environment} functions environment. ` +
        "Emulator signals must never be present in staging or production runtimes.",
    );
  }
}

export const SYNTHETIC_DEMO_PROJECT_ID = "demo-gyanichacha";

/**
 * Backend-enforced emulator-only gate for synthetic provisioning/verification
 * (Phase 4B.3). Requires the demo project AND an emulator runtime signal, so
 * these callables refuse on any live Firebase project even if deployed.
 */
export function isSyntheticEmulatorEnvironment(): boolean {
  const projectId = getProjectId();
  if (projectId !== SYNTHETIC_DEMO_PROJECT_ID) {
    return false;
  }
  return isEmulator() || process.env.FIRESTORE_EMULATOR_HOST !== undefined;
}
