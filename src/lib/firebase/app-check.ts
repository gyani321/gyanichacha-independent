import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import type { FirebaseApp } from "firebase/app";
import { getAppCheckSiteKey, getFirebaseEnvRecord, isAppCheckDebugTokenEnabled } from "./config";
import { isEmulatorMode } from "./emulators";

/**
 * Optional browser App Check foundation.
 *
 * Phase 2 does not enforce App Check. When a site key is configured, this
 * initializes the client provider so later phases can enable monitoring and
 * enforcement deliberately. Emulator-only development and missing keys are a
 * no-op.
 *
 * App Check is an abuse-control layer. It does not replace Authentication,
 * authorization, Security Rules or server-side validation.
 */

let cachedAppCheck: AppCheck | undefined;

type DebugGlobal = typeof globalThis & {
  FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
};

export function initializeClientAppCheck(app: FirebaseApp): AppCheck | null {
  if (typeof window === "undefined" || isEmulatorMode(getFirebaseEnvRecord())) {
    return null;
  }

  if (cachedAppCheck) {
    return cachedAppCheck;
  }

  const siteKey = getAppCheckSiteKey();

  if (!siteKey) {
    return null;
  }

  if (isAppCheckDebugTokenEnabled()) {
    (globalThis as DebugGlobal).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }

  cachedAppCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  });

  return cachedAppCheck;
}
