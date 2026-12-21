import "server-only";
import { getAdminApp, getAdminAuth, getAdminDb, getAdminProjectId } from "@/lib/firebase/admin";
import { isActiveCloudStagingAccess } from "../../functions/src/modules/accounts/state-machine";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import {
  assertBackendEnvironment,
  classifyAuthFailure,
  credentialMechanism,
  FixedWindowRateLimiter,
  SPARK_CLOUD_PROJECT_ID,
  type AuthFailureStage,
} from "./backend-guard";

/**
 * Shared handler invocation for the trusted Next.js backend (Phase 5J.1).
 *
 * The canonical business logic lives in `functions/src` (compiled to
 * `functions/lib`). Each export is a v2 `CallableFunction` whose
 * `run(CallableRequest)` executes the exact same handler the deployed
 * Cloud Functions transport will call — no business logic is duplicated
 * here. This module only supplies the Admin app context (so handler
 * `initializeApp()` reuses it) and verifies the environment pin.
 *
 * Build order matters: `npm run functions:build` must have produced
 * `functions/lib/index.js` (dev:cloud/dev:local run it via the usual
 * build; `npm run validate` builds first). The import below is the
 * compiled output on purpose — Next/TypeScript stays out of the
 * Functions package's own build.
 */
// Load via an absolute runtime path (project-root-relative): a bundler-
// relative require resolves against the emitted chunk location
// (.next/server/...), not this source file, and silently yields no
// handlers. The server is always launched from the project root
// (scripts/dev-mode.mjs / npm run dev|start), so cwd is stable.
/* eslint-disable @typescript-eslint/no-require-imports -- compiled CJS handlers, see above */
const handlerModule = (() => {
  const { createRequire } = require("node:module") as typeof import("node:module");
  const { join } = require("node:path") as typeof import("node:path");
  const libPath = join(process.cwd(), "functions/lib/index.js");
  return createRequire(libPath)(libPath) as Record<
    string,
    { run(request: unknown): Promise<unknown> } | unknown
  >;
})();
/* eslint-enable @typescript-eslint/no-require-imports */

export interface BackendAuthData {
  readonly uid: string;
  readonly token: Record<string, unknown>;
}

export class BackendHandlerError extends Error {
  readonly status: string;
  constructor(status: string, message: string) {
    super(message);
    this.name = "BackendHandlerError";
    this.status = status;
  }
}

function handlerFor(name: string): { run(request: unknown): Promise<unknown> } | null {
  const candidate = handlerModule[name];
  // CallableFunction values are functions carrying a `.run` method (not
  // plain objects) — accept both shapes.
  if (
    (typeof candidate === "function" || (candidate !== null && typeof candidate === "object")) &&
    typeof (candidate as { run?: unknown }).run === "function"
  ) {
    return candidate as unknown as { run(request: unknown): Promise<unknown> };
  }
  return null;
}

export function hasBackendHandler(name: string): boolean {
  return handlerFor(name) !== null;
}

/**
 * Safe structured auth-failure log (Phase 6.1 hotfix). Logs only stage,
 * SDK error code, expected project, credential mechanism label, and the
 * correlation id — never tokens, headers, emails, or credential contents.
 */
const authLogs=new FixedWindowRateLimiter(20);
function logAuthFailure(
  stage: AuthFailureStage,
  error: unknown,
  correlationId?: string,
): void {
  if(!authLogs.check("auth"))return;
  const classification = classifyAuthFailure(error);
  console.error(
    JSON.stringify({
      event: "backend-auth-failure",
      correlationId: correlationId ?? null,
      stage: classification.stage === "unknown" ? stage : classification.stage,
      errorCode: classification.errorCode && /^(?:auth|app)\/[a-z-]{1,48}$/.test(classification.errorCode)?classification.errorCode:null,
      expectedProjectId: SPARK_CLOUD_PROJECT_ID,
      credentialMechanism: credentialMechanism(process.env),
      clientStatus: classification.clientStatus,
    }),
  );
}

/** Verify an ID token with Admin SDK; returns trusted auth data. */
export async function verifyBackendToken(
  token: string,
  correlationId?: string,
): Promise<BackendAuthData> {
  const capabilities = getFirebaseCapabilities(getFirebaseEnvRecord());
  try {
    assertBackendEnvironment(process.env, getAdminProjectId(), capabilities.mode);
  } catch (error) {
    logAuthFailure("environment", error, correlationId);
    throw new BackendHandlerError(
      "internal",
      "Backend authentication environment is unavailable.",
    );
  }
  let decoded: Awaited<ReturnType<ReturnType<typeof getAdminAuth>["verifyIdToken"]>>;
  try {
    // checkRevoked=true: expired AND revoked (e.g. logout/password-change/
    // admin-revoked) tokens are rejected, not just signature-valid ones.
    // Wrong-project tokens fail signature/audience validation against the
    // pinned Admin app.
    decoded = await getAdminAuth().verifyIdToken(token, true);
  } catch (error) {
    const classification = classifyAuthFailure(error);
    logAuthFailure(classification.stage, error, correlationId);
    if (classification.clientStatus === "internal") {
      // Operational failure (credentials/IAM/init) — distinguishable from a
      // bad user token in logs and by status class, still generic to clients.
      throw new BackendHandlerError(
        "internal",
        "Backend authentication is unavailable.",
      );
    }
    throw error;
  }
  return { uid: decoded.uid, token: decoded as unknown as Record<string, unknown> };
}

/**
 * Route-level cloud pre-check (defense in depth, Phase 5J.1 hardening).
 * In cloud modes every callable except the public probe and the soft
 * `getMyAccount` must present an active staging membership, and a
 * suspended provisioned account is denied immediately — even for the few
 * handlers whose own gate is narrower (e.g. contributor application).
 * Handler-internal gates remain authoritative and re-run regardless.
 */
export async function assertRouteCloudAccess(
  callable: string,
  auth: BackendAuthData,
): Promise<void> {
  if (callable === "healthCheck" || callable === "getMyAccount") return;
  const capabilities = getFirebaseCapabilities(getFirebaseEnvRecord());
  if (capabilities.mode === "emulator") return;
  const db = getAdminDb();
  const [membershipSnap, userSnap] = await Promise.all([
    db.doc(`stagingTesters/${auth.uid}`).get(),
    db.doc(`users/${auth.uid}`).get(),
  ]);
  const membership = membershipSnap.exists
    ? (membershipSnap.data() as Record<string, unknown>)
    : null;
  if (!isActiveCloudStagingAccess(membership, auth.uid, Date.now())) {
    throw new BackendHandlerError(
      "permission-denied",
      "This account is not an authorized cloud staging tester.",
    );
  }
  if (userSnap.exists) {
    const status = (userSnap.data() as Record<string, unknown>).accountStatus;
    if (status !== "active") {
      throw new BackendHandlerError("permission-denied", "This account is not active.");
    }
  }
}

function toHandlerError(error: unknown): BackendHandlerError {
  if (error instanceof BackendHandlerError) return error;
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code: unknown }).code);
    const message =
      error instanceof Error && error.message ? error.message : "Backend operation failed.";
    // HttpsError codes are bare statuses ("permission-denied", ...).
    if(error instanceof Error && "httpErrorCode" in error && !["unknown","internal","data-loss"].includes(code))return new BackendHandlerError(code.replace(/^functions\//, ""), message);
    return new BackendHandlerError(["14","4"].includes(code)?"unavailable":"internal","Backend operation failed.");
  }

  return new BackendHandlerError("internal", "Backend operation failed.");
}

/**
 * Invoke one canonical handler with a server-constructed CallableRequest.
 * Client-supplied uid/role/status are never read — `auth` comes only from
 * the Admin-verified token.
 *
 * Direct `.run()` invocation preserves every handler-internal check
 * (auth presence, verified email, staging membership, stored role/status,
 * scopes, ownership, Zod validation, transactions, audit). One framework
 * check is NOT re-run by `.run()`: App Check enforcement. Every canonical
 * handler currently sets `enforceAppCheck: false` (repo-verified), so no
 * enabled check is bypassed; if a handler ever enables it, this route
 * must verify an App Check token first or reject that callable.
 */
export async function invokeBackendCallable(
  name: string,
  data: Readonly<Record<string, unknown>>,
  auth: BackendAuthData | null,
): Promise<unknown> {
  const capabilities = getFirebaseCapabilities(getFirebaseEnvRecord());
  assertBackendEnvironment(process.env, getAdminProjectId(), capabilities.mode);
  void getAdminApp();
  const handler = handlerFor(name);
  if (!handler) {
    throw new BackendHandlerError("not-found", `Unknown backend operation: ${name}`);
  }
  try {
    return await handler.run({ data, ...(auth ? { auth } : {}) });
  } catch (error) {
    throw toHandlerError(error);
  }
}
