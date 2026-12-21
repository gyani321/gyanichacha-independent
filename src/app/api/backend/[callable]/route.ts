import { NextResponse } from "next/server";
import {
  BackendHandlerError,
  assertRouteCloudAccess,
  hasBackendHandler,
  invokeBackendCallable,
  verifyBackendToken,
  type BackendAuthData,
} from "@/server/backend-handlers";
import {
  FixedWindowRateLimiter,
  readEnvelope,
  safeOrigin,
  PUBLIC_CALLABLES,
  STORAGE_DEPENDENT_CALLABLES,
  httpStatusForCallableStatus,
  isSparkAllowedCallable,
  isValidCallableName,
  parseBearerToken,
} from "@/server/backend-guard";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

/**
 * Trusted Next.js backend transport (Phase 5J.1) — Spark mode.
 *
 * POST /api/backend/<callable>  { "data": { ... } }
 *   -> 200 { "result": ... }
 *   -> 4xx/5xx { "error": { "status": "...", "message": "..." } }
 *
 * Security: ID token verified with Admin SDK (project-pinned), bounded
 * body, per-client rate limit, no-store responses, storage-dependent
 * operations denied on Spark, and all authorization re-enforced inside
 * the shared handlers (handlers re-read stored role/status/membership —
 * Admin SDK bypasses Firestore rules, so this route never trusts client
 * uid/role/status). This route is for controlled localhost testing; it is
 * not a public deployment target.
 */

// Next 16 Cache Components: route-segment `runtime`/`dynamic` config is
// incompatible (POST handlers are dynamic and Node-runtime by default).

const limiter = new FixedWindowRateLimiter();
const accountLimiter = new FixedWindowRateLimiter();
const logs = new FixedWindowRateLimiter(40);

export async function POST(request: Request, context: { params: Promise<{ callable: string }> }) {
  const correlationId = crypto.randomUUID();
  const start = performance.now();
  let operation = "unknown";
  let category = "ok";
  function errorResponse(status: string, message: string) {
    const http = httpStatusForCallableStatus(status);
    category = http === 500 ? "internal" : status;
    return NextResponse.json(
      {
        error: {
          status: category,
          message: http >= 500 ? "Backend operation unavailable." : message,
          reference: correlationId,
        },
      },
      { status: http },
    );
  }
  async function dispatch() {
    const { callable } = await context.params;
    if (!safeOrigin(request)) return errorResponse("permission-denied", "Origin denied.");
    const forwarded = request.headers
      .get("x-forwarded-for")
      ?.split(",")
      .at(-1)
      ?.trim()
      .slice(0, 64);
    if (!limiter.check(forwarded || "localhost"))
      return errorResponse("resource-exhausted", "Please wait a moment.");
    if (
      !isValidCallableName(callable) ||
      !isSparkAllowedCallable(callable) ||
      !hasBackendHandler(callable)
    ) {
      return errorResponse("not-found", "Unknown backend operation.");
    }

    operation = callable;
    let data: Record<string, unknown>;
    try {
      data = await readEnvelope(request);
    } catch {
      return errorResponse("invalid-argument", "Expected a bounded JSON request.");
    }

    const capabilities = getFirebaseCapabilities(getFirebaseEnvRecord());

    if (STORAGE_DEPENDENT_CALLABLES.has(callable) && !capabilities.storage) {
      return errorResponse(
        "failed-precondition",
        "This file operation requires Cloud Storage (Blaze) and is unavailable in Spark mode. " +
          "Text content and external video references remain available.",
      );
    }

    let auth: BackendAuthData | null = null;
    const token = parseBearerToken(request.headers.get("authorization"));
    if (token) {
      try {
        auth = await verifyBackendToken(token, correlationId);
      } catch (error) {
        if (error instanceof BackendHandlerError) {
          // Operational auth failures (environment/credentials/IAM) are logged
          // server-side with stage+code; clients still get a generic message.
          return errorResponse(
            error.status,
            error.status === "internal"
              ? "Backend authentication is unavailable."
              : "Authentication is required.",
          );
        }
        return errorResponse("unauthenticated", "Authentication is required.");
      }
    } else if (!PUBLIC_CALLABLES.has(callable)) {
      return errorResponse("unauthenticated", "Authentication is required.");
    }

    try {
      if (auth) {
        if (!accountLimiter.check(auth.uid))
          return errorResponse("resource-exhausted", "Please wait a moment.");
        await assertRouteCloudAccess(callable, auth);
      }
      const result = await invokeBackendCallable(callable, data, auth);
      return NextResponse.json(
        { result },
        { headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } },
      );
    } catch (error) {
      if (error instanceof BackendHandlerError) {
        return errorResponse(error.status, error.message);
      }

      return errorResponse("internal", "Backend operation failed.");
    }
  }

  let response: NextResponse;
  try {
    response = await dispatch();
  } catch {
    response = errorResponse("internal", "Backend unavailable.");
  }
  response.headers.set("cache-control", "private, no-store");
  response.headers.set("x-request-id", correlationId);
  if (response.status === 429)
    response.headers.set("retry-after", String(60 - (Math.floor(Date.now() / 1000) % 60)));
  const ms = Math.round(performance.now() - start);
  if (logs.check(String(response.status)))
    console.info(
      JSON.stringify({
        event: "backend",
        correlationId,
        operation,
        status: response.status,
        category,
        ms,
      }),
    );
  return response;
}
