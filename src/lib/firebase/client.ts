import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, type Functions } from "firebase/functions";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { FirebaseConfigurationError } from "@/lib/errors";
import { getFirebaseClientConfig, getFirebaseEnvRecord } from "./config";
import { getFirebaseCapabilities } from "./capabilities";
import { EMULATOR_HOST, EMULATOR_PORTS, FUNCTIONS_REGION, isEmulatorMode } from "./emulators";

/**
 * Browser-only Firebase client.
 *
 * The Firebase web SDK is initialized lazily so server rendering and builds do
 * not require configuration. Emulator connections happen once per browser
 * session, even with Next.js fast refresh.
 */

let cachedApp: FirebaseApp | undefined;
let cachedAuth: Auth | undefined;
let cachedFirestore: Firestore | undefined;
let cachedStorage: FirebaseStorage | undefined;
let cachedFunctions: Functions | undefined;

const EMULATOR_CONNECTION_FLAG = "__gyanichachaEmulatorsConnected";
const EMULATOR_APP_FLAG = "__gyanichachaEmulatorApp";

type EmulatorGlobal = typeof globalThis & {
  [EMULATOR_CONNECTION_FLAG]?: boolean;
  [EMULATOR_APP_FLAG]?: FirebaseApp;
};

function assertBrowser(): void {
  if (typeof window === "undefined") {
    throw new Error("The Firebase client SDK is browser-only. Use the Admin SDK in server code.");
  }
}

export function getFirebaseApp(): FirebaseApp {
  assertBrowser();

  if (cachedApp) {
    return cachedApp;
  }

  const globalScope = globalThis as EmulatorGlobal;

  if (getApps().length > 0) {
    cachedApp = getApp();
  } else if (isEmulatorMode(getFirebaseEnvRecord()) && globalScope[EMULATOR_APP_FLAG]) {
    cachedApp = globalScope[EMULATOR_APP_FLAG];
  } else {
    cachedApp = initializeApp(getFirebaseClientConfig());
    globalScope[EMULATOR_APP_FLAG] = cachedApp;
  }

  connectEmulatorsOnce(cachedApp);
  return cachedApp;
}

function connectEmulatorsOnce(app: FirebaseApp): void {
  if (!isEmulatorMode(getFirebaseEnvRecord())) {
    return;
  }

  const globalScope = globalThis as EmulatorGlobal;

  if (globalScope[EMULATOR_CONNECTION_FLAG]) {
    return;
  }

  const auth = getAuth(app);
  const firestore = getFirestore(app);
  const storage = getStorage(app);
  const functions = getFunctions(app, FUNCTIONS_REGION);

  // The modular SDK throws if an emulator is connected twice. The global flag
  // protects against hot-reload module re-evaluation.
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:${EMULATOR_PORTS.auth}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(firestore, EMULATOR_HOST, EMULATOR_PORTS.firestore);
  connectStorageEmulator(storage, EMULATOR_HOST, EMULATOR_PORTS.storage);
  connectFunctionsEmulator(functions, EMULATOR_HOST, EMULATOR_PORTS.functions);

  globalScope[EMULATOR_CONNECTION_FLAG] = true;
}

export function getFirebaseAuth(): Auth {
  cachedAuth ??= getAuth(getFirebaseApp());
  return cachedAuth;
}

export function getFirebaseFirestore(): Firestore {
  cachedFirestore ??= getFirestore(getFirebaseApp());
  return cachedFirestore;
}

/**
 * Cloud Storage and Cloud Functions are unavailable on Spark (Phase 5J
 * capability system). Accessors throw a clear, catchable error when called
 * so application startup (app/Auth/Firestore) still succeeds, and callers
 * should check `getFirebaseCapabilities` first to avoid doomed requests.
 */
function assertServiceAvailable(service: "Cloud Storage" | "Cloud Functions"): void {
  const capabilities = getFirebaseCapabilities(getFirebaseEnvRecord());
  if (service === "Cloud Storage") {
    if (!capabilities.storage) {
      throw new FirebaseConfigurationError(
        "Cloud Storage requires the Blaze plan and a verified bucket; file uploads are " +
          "unavailable on the current Spark setup. Text content and external video references work.",
      );
    }
    return;
  }
  // Direct Functions SDK is only used by the emulator-callables and future
  // cloud-functions transports. On Spark the Next.js API transport serves
  // the same handlers (see callable-transport.ts).
  if (capabilities.backendTransport === "nextjs-api") {
    throw new FirebaseConfigurationError(
      "Cloud Functions are not deployed on Spark; backend calls go through the trusted " +
        "Next.js API transport (callBackend), not the Functions SDK.",
    );
  }
}

export function getFirebaseStorage(): FirebaseStorage {
  assertServiceAvailable("Cloud Storage");
  cachedStorage ??= getStorage(getFirebaseApp());
  return cachedStorage;
}

export function getFirebaseFunctions(): Functions {
  assertServiceAvailable("Cloud Functions");
  cachedFunctions ??= getFunctions(getFirebaseApp(), FUNCTIONS_REGION);
  return cachedFunctions;
}
