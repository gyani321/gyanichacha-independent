import { existsSync, readdirSync, statSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";

/**
 * Shared diagnostics for administrator recovery scripts (Phase 5B.1B).
 *
 * These helpers deliberately distinguish "the emulator is unreachable" from
 * "the identity/document is missing". Conflating the two caused the Phase 5B.1A
 * finding F-06, where a stopped emulator was reported as a missing user.
 */

export type RecoveryFailureCode =
  | "environment"
  | "project"
  | "auth-unavailable"
  | "firestore-unavailable"
  | "functions-unavailable"
  | "identity-missing"
  | "identity-unverified"
  | "account-conflict"
  | "permission-update-failed"
  | "unknown";

export class AdminRecoveryError extends Error {
  readonly code: RecoveryFailureCode;

  constructor(code: RecoveryFailureCode, message: string) {
    super(message);
    this.name = "AdminRecoveryError";
    this.code = code;
  }
}

export function errorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function isConnectivityFailure(error: unknown): boolean {
  const code = errorCode(error);
  if (
    code &&
    ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENOTFOUND", "EPIPE"].includes(code)
  ) {
    return true;
  }
  return /ECONNREFUSED|ECONNRESET|ETIMEDOUT|EHOSTUNREACH|ENOTFOUND|UNAVAILABLE|connection refused|socket hang up/i.test(
    errorMessage(error),
  );
}

function hosts() {
  return {
    auth: process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "(unset)",
    firestore: process.env.FIRESTORE_EMULATOR_HOST ?? "(unset)",
    storage:
      process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? process.env.STORAGE_EMULATOR_HOST ?? "(unset)",
  };
}

export async function probeAuth(auth: Auth): Promise<boolean> {
  try {
    await auth.listUsers(1);
    return true;
  } catch {
    return false;
  }
}

export async function probeFirestore(db: Firestore): Promise<boolean> {
  try {
    await db.collection("users").limit(1).get();
    return true;
  } catch {
    return false;
  }
}

export function checkPort(port: number, host = "127.0.0.1", timeoutMs = 800): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const socket = createConnection({ port, host });
    const finish = (open: boolean) => {
      socket.destroy();
      resolvePromise(open);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    socket.once("connect", () => {
      clearTimeout(timer);
      finish(true);
    });
    socket.once("error", () => {
      clearTimeout(timer);
      finish(false);
    });
  });
}

/**
 * A TCP check only proves the Functions emulator process is listening; it does
 * not prove the callables loaded. Probe `healthCheck` over the real callable
 * protocol so bootstrap/doctor can distinguish "not ready" from "ready".
 */
export async function probeFunctions(timeoutMs = 5000): Promise<boolean> {
  if (!(await checkPort(5001))) return false;
  // Functions cold-start on first load can take several seconds; retry briefly
  // so a still-loading emulator is not misreported as broken.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(
        "http://127.0.0.1:5001/demo-gyanichacha/us-central1/healthCheck",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ data: {} }),
          signal: AbortSignal.timeout(timeoutMs),
        },
      );
      if (response.ok) return true;
    } catch {
      // fall through to retry
    }
    if (attempt < 2) await new Promise((resolvePromise) => setTimeout(resolvePromise, 1000));
  }
  return false;
}

export interface FunctionsBuildState {
  ready: boolean;
  stale: boolean;
  reason?: string;
}

export function functionsBuildState(repoRoot: string): FunctionsBuildState {
  const entry = join(repoRoot, "functions", "lib", "index.js");
  if (!existsSync(entry)) {
    return { ready: false, stale: false, reason: "functions/lib/index.js is missing" };
  }
  const builtAt = statSync(entry).mtimeMs;
  const sourceAt = newestMtime(join(repoRoot, "functions", "src"));
  return { ready: true, stale: sourceAt > builtAt + 1000 };
}

function newestMtime(directory: string): number {
  let newest = 0;
  if (!existsSync(directory)) return newest;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) newest = Math.max(newest, newestMtime(path));
    else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".js"))) {
      newest = Math.max(newest, statSync(path).mtimeMs);
    }
  }
  return newest;
}

export async function assertAuthReachable(auth: Auth): Promise<void> {
  if (await probeAuth(auth)) return;
  const { auth: host } = hosts();
  throw new AdminRecoveryError(
    "auth-unavailable",
    `Authentication Emulator unavailable at ${host}. ` +
      "Start the suite with `npm run firebase:emulators` and retry. " +
      "This is not a missing-user error.",
  );
}

export async function assertFirestoreReachable(db: Firestore): Promise<void> {
  if (await probeFirestore(db)) return;
  const { firestore: host } = hosts();
  throw new AdminRecoveryError(
    "firestore-unavailable",
    `Firestore Emulator unavailable at ${host}. ` +
      "Start the suite with `npm run firebase:emulators` and retry.",
  );
}

export async function assertFunctionsReady(repoRoot: string): Promise<void> {
  const state = functionsBuildState(repoRoot);
  if (!state.ready) {
    throw new AdminRecoveryError(
      "functions-unavailable",
      `Functions are not built (${state.reason ?? "unknown reason"}). ` +
        "Run `npm run functions:build`, then restart the emulator suite.",
    );
  }
  if (!(await probeFunctions())) {
    throw new AdminRecoveryError(
      "functions-unavailable",
      "Functions Emulator is not ready on 127.0.0.1:5001 (healthCheck failed). " +
        "Start the full suite with `npm run firebase:emulators` (it builds Functions first).",
    );
  }
}
