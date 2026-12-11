import { onCall } from "firebase-functions/v2/https";
import { getFunctionsEnvironment, isEmulator } from "../../config/env";

/**
 * Minimal liveness function. It exposes no credentials, configuration values or
 * internal infrastructure details.
 */
export const healthCheck = onCall({ enforceAppCheck: false, cors: true }, () => ({
  status: "ok",
  service: "gyanichacha-functions",
  version: "0.1.0",
  environment: getFunctionsEnvironment(),
  emulator: isEmulator(),
}));
