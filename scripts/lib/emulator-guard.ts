/**
 * Guard for scripts that can mutate emulator data.
 *
 * A script must prove that it is pointed at the local demo emulator, not a
 * cloud project, before deleting or writing anything.
 */

export const DEMO_PROJECT_ID = "demo-gyanichacha";

type Env = Readonly<Record<string, string | undefined>>;

export class UnsafeEmulatorEnvironmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeEmulatorEnvironmentError";
  }
}

export interface VerifiedEmulatorEnvironment {
  readonly projectId: string;
  readonly firestoreHost: string;
  readonly authHost: string;
  readonly storageHost: string;
}

function assertLoopback(hostValue: string, label: string): string {
  const withoutScheme = hostValue.replace(/^https?:\/\//, "");
  const host = withoutScheme.split(":")[0] ?? "";

  if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1") {
    throw new UnsafeEmulatorEnvironmentError(
      `${label} must point at loopback for emulator scripts. Received "${hostValue}".`,
    );
  }

  return hostValue;
}

export function assertSafeEmulatorEnvironment(env: Env = process.env): VerifiedEmulatorEnvironment {
  if (env.NEXT_PUBLIC_FIREBASE_CLOUD_DEV === "true" || env.FIREBASE_CLOUD_DEV === "true") {
    throw new UnsafeEmulatorEnvironmentError(
      "Refusing to run emulator data scripts in cloud-dev mode. Seed/reset against the " +
        "live project are prohibited.",
    );
  }

  if (env.NODE_ENV === "production") {
    throw new UnsafeEmulatorEnvironmentError(
      "Refusing to run emulator data scripts with NODE_ENV=production.",
    );
  }

  if (env.NEXT_PUBLIC_APP_ENV === "production") {
    throw new UnsafeEmulatorEnvironmentError(
      "Refusing to run emulator data scripts with NEXT_PUBLIC_APP_ENV=production.",
    );
  }

  if (env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS !== "true") {
    throw new UnsafeEmulatorEnvironmentError(
      "Refusing to run without NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true.",
    );
  }

  const projectId =
    env.FIREBASE_ADMIN_PROJECT_ID ?? env.GCLOUD_PROJECT ?? env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (projectId !== DEMO_PROJECT_ID) {
    throw new UnsafeEmulatorEnvironmentError(
      `Refusing to run against project "${projectId ?? "(unset)"}". ` +
        `Only "${DEMO_PROJECT_ID}" is allowed.`,
    );
  }

  const firestoreHost = env.FIRESTORE_EMULATOR_HOST;
  const authHost = env.FIREBASE_AUTH_EMULATOR_HOST;
  const storageHost = env.FIREBASE_STORAGE_EMULATOR_HOST ?? env.STORAGE_EMULATOR_HOST;

  if (!firestoreHost || !authHost || !storageHost) {
    throw new UnsafeEmulatorEnvironmentError(
      "Firestore, Auth and Storage emulator hosts must all be configured.",
    );
  }

  assertLoopback(firestoreHost, "FIRESTORE_EMULATOR_HOST");
  assertLoopback(authHost, "FIREBASE_AUTH_EMULATOR_HOST");
  assertLoopback(storageHost, "FIREBASE_STORAGE_EMULATOR_HOST/STORAGE_EMULATOR_HOST");

  return {
    projectId,
    firestoreHost,
    authHost,
    storageHost,
  };
}
