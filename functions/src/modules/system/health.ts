import { onCall } from "firebase-functions/v2/https";
import { getFunctionsEnvironment, isEmulator } from "../../config/env";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const pkg = require("../../../package.json") as { version?: string };

/**
 * Minimal liveness function. It exposes no credentials, configuration values or
 * internal infrastructure details.
 */
export const healthCheck = onCall({ enforceAppCheck: false, cors: true }, () => ({
  status: "ok",
  service: "gyanichacha-functions",
  version: pkg.version ?? "unknown",
  environment: getFunctionsEnvironment(),
  emulator: isEmulator(),
}));
