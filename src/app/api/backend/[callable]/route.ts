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
  MAX_BACKEND_BODY_BYTES,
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

function errorResponse(status: string, message: string): NextResponse {
  const reference=status==="internal"?crypto.randomUUID():undefined;
  if(reference)console.error("[backend] internal failure",{reference});
  return NextResponse.json(
    { error: { status, message, reference } },
    {
      status: httpStatusForCallableStatus(status),
      headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
    },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ callable: string }> },
): Promise<NextResponse> {
  const { callable } = await context.params;
  const correlationId =
    request.headers.get("x-request-id")?.slice(0, 80) || crypto.randomUUID();

  if (
    !isValidCallableName(callable) ||
    !isSparkAllowedCallable(callable) ||
    !hasBackendHandler(callable)
  ) {
    return errorResponse("not-found", "Unknown backend operation.");
  }

  // Behind Render's proxy the originating client is the LAST
  // X-Forwarded-For entry (earlier entries are client-spoofable).
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",") ?? [];
  const clientKey = forwardedFor[forwardedFor.length - 1]?.trim() || "localhost";
  if (!limiter.check(clientKey)) {
    return errorResponse("resource-exhausted", "Too many requests. Please wait a moment.");
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BACKEND_BODY_BYTES) {
    return errorResponse("invalid-argument", "Request body is too large.");
  }

  let data: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text.length > MAX_BACKEND_BODY_BYTES) {
      return errorResponse("invalid-argument", "Request body is too large.");
    }
    if (text) {
      const parsed = JSON.parse(text) as { data?: unknown };
      if (parsed.data !== undefined && parsed.data !== null) {
        if (typeof parsed.data !== "object" || Array.isArray(parsed.data)) {
          return errorResponse("invalid-argument", "Request data must be an object.");
        }
        data = parsed.data as Record<string, unknown>;
      }
    }
  } catch {
    return errorResponse("invalid-argument", "Request body must be valid JSON.");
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
    console.error("[backend] Unexpected route error");
    return errorResponse("internal", "Backend operation failed.");
  }
}
