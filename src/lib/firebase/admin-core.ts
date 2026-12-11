import {
  applicationDefault,
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type AppOptions,
  type Credential,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { FirebaseConfigurationError } from "@/lib/errors";
import {
  assertEmulatorEnvironmentIsSafe,
  DEMO_PROJECT_ID,
  EMULATOR_HOST,
  EMULATOR_PORTS,
  isEmulatorMode,
} from "./emulators";

/**
 * Server-only Admin SDK core.
 *
 * This module has no `server-only` import so trusted local scripts can use it.
 * Application code must import `./admin`, which enforces the server boundary.
 *
 * The Admin SDK bypasses Security Rules. Every caller must still validate the
 * actor, authorization, input and business invariants independently.
 */

let cachedApp: App | undefined;

function resolveProjectId(): string {
  const configured =
    process.env.FIREBASE_ADMIN_PROJECT_ID ??
    process.env.GCLOUD_PROJECT ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (isEmulatorMode()) {
    const projectId = configured ?? DEMO_PROJECT_ID;

    if (projectId !== DEMO_PROJECT_ID) {
      throw new FirebaseConfigurationError(
        `Admin emulator mode only supports "${DEMO_PROJECT_ID}". Received "${projectId}".`,
      );
    }

    return projectId;
  }

  if (!configured) {
    throw new FirebaseConfigurationError(
      "FIREBASE_ADMIN_PROJECT_ID is required outside emulator mode.",
    );
  }

  if (configured === DEMO_PROJECT_ID) {
    throw new FirebaseConfigurationError(
      `The demo project "${DEMO_PROJECT_ID}" cannot be used outside emulator mode.`,
    );
  }

  return configured;
}

function resolveStorageBucket(projectId: string): string {
  return process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? `${projectId}.appspot.com`;
}

function configureEmulatorEnvironment(): void {
  if (!isEmulatorMode()) {
    return;
  }

  assertEmulatorEnvironmentIsSafe();

  process.env.FIRESTORE_EMULATOR_HOST ??= `${EMULATOR_HOST}:${EMULATOR_PORTS.firestore}`;
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= `${EMULATOR_HOST}:${EMULATOR_PORTS.auth}`;
  process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= `${EMULATOR_HOST}:${EMULATOR_PORTS.storage}`;
  process.env.STORAGE_EMULATOR_HOST ??= `http://${EMULATOR_HOST}:${EMULATOR_PORTS.storage}`;
}

function resolveProductionCredential(projectId: string): Credential {
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

  if (clientEmail && privateKey) {
    return cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    });
  }

  if (clientEmail || privateKey) {
    throw new FirebaseConfigurationError(
      "Firebase Admin credentials are partially configured. Provide both " +
        "FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY, or neither to use Application Default Credentials.",
    );
  }

  return applicationDefault();
}

export function getAdminApp(): App {
  if (cachedApp) {
    return cachedApp;
  }

  configureEmulatorEnvironment();

  const projectId = resolveProjectId();
  const existingApps = getApps();

  if (existingApps.length > 0) {
    cachedApp = getApp();
    return cachedApp;
  }

  const options: AppOptions = {
    projectId,
    storageBucket: resolveStorageBucket(projectId),
  };

  if (!isEmulatorMode()) {
    options.credential = resolveProductionCredential(projectId);
  }

  cachedApp = initializeApp(options);

  return cachedApp;
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

export function getAdminStorage(): Storage {
  return getStorage(getAdminApp());
}

export function getAdminProjectId(): string {
  return getAdminApp().options.projectId ?? resolveProjectId();
}
