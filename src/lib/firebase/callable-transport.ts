import { httpsCallable } from "firebase/functions";
import { getFirebaseAuth, getFirebaseFunctions } from "@/lib/firebase/client";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

/**
 * Typed backend transport (Phase 5J.1). Frontend services call
 * `callBackend(name, args)` only — the transport selects exactly one path:
 *
 * - emulator-callables / cloud-functions: Firebase `httpsCallable`
 *   (identical behaviour to the pre-5J.1 services, errors preserved).
 * - nextjs-api (Spark): `POST /api/backend/<name>` with a force-refreshed
 *   ID token. The Next server verifies the token with Admin SDK and invokes
 *   the same callable handler. Errors are re-thrown with
 *   `functions/<status>` codes so existing `accountErrorCode` handling works.
 *
 * There is no silent fallback: the mode is resolved from the locked
 * Firebase mode + explicit deployed flags (see capabilities.ts).
 */

export class BackendCallableError extends Error {
  readonly code: string;
  readonly status: string;
  constructor(status: string, message: string, readonly reference?:string) {
    super(message);
    this.name = "BackendCallableError";
    this.status = status;
    this.code = `functions/${status}`;
  }
}

interface BackendErrorBody {
  readonly error?: { readonly status?: string; readonly reference?:string; readonly message?: string };
}

/** Pure mapper for Next-API error bodies (unit-tested). */
export function backendErrorFromBody(body: unknown, httpStatus: number): BackendCallableError {
  const parsed = (body ?? {}) as BackendErrorBody;
  const status = parsed.error?.status && typeof parsed.error.status === "string"
    ? parsed.error.status
    : httpStatus === 401
      ? "unauthenticated"
      : httpStatus === 403
        ? "permission-denied"
        : httpStatus === 404
          ? "not-found"
          : httpStatus === 429
            ? "resource-exhausted"
            : "internal";
  const message =
    typeof parsed.error?.message === "string" && parsed.error.message
      ? parsed.error.message
      : "Backend request failed.";
  return new BackendCallableError(status, message,parsed.error?.reference);
}

async function refreshIdToken(): Promise<string | null> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return null;
  return user.getIdToken(true).catch(() => null);
}

export async function callBackend<TArgs, TResult>(name: string, args: TArgs): Promise<TResult> {
  const transport = getFirebaseCapabilities(getFirebaseEnvRecord()).backendTransport;

  if (transport !== "nextjs-api") {
    await refreshIdToken().catch(() => undefined);
    const fn = httpsCallable<TArgs, TResult>(getFirebaseFunctions(), name);
    return (await fn(args)).data;
  }

  const token = await refreshIdToken();
  if (!token) {
    throw new BackendCallableError("unauthenticated", "Authentication is required.");
  }
  let response: Response;
  try {
    response = await fetch(`/api/backend/${encodeURIComponent(name)}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ data: args ?? {} }),
      cache: "no-store",
    });
  } catch {
    throw new BackendCallableError("unavailable", "Backend request failed.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw backendErrorFromBody(body, response.status);
  }
  const result = (body as { result?: unknown } | null)?.result;
  return result as TResult;
}

/** Compatibility shim matching the old `httpsCallable` call shape. */
export function createCallable<TArgs, TResult>(
  name: string,
): (args: TArgs) => Promise<{ readonly data: TResult }> {
  return async (args: TArgs) => ({ data: await callBackend<TArgs, TResult>(name, args) });
}
