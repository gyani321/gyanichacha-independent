import type { User } from "firebase/auth";

/**
 * Shared callable invocation for emulator integration tests (Phase 5B.1E
 * hardening, KNOWN_ISSUES #38).
 *
 * Evidence behind this design: on this workstation the Functions emulator
 * intermittently fails first-use loads ("Failed to load function") and cold
 * starts can exceed a single request's patience. The helper therefore:
 *  - bounds every attempt with a 60s abort signal (no hanging promises), and
 *  - retries exactly once, only for transport failures (fetch rejection,
 *    timeout, non-JSON/5xx responses without a callable payload) — i.e.
 *    infrastructure failures, never application-level error statuses.
 * Assertion semantics are unchanged: every test still receives the real
 * callable result/error produced by the server.
 */
export const FUNCTIONS_BASE = process.env.TEST_NEXT_BACKEND === "true"
  ? "http://127.0.0.1:3001/api/backend"
  : "http://127.0.0.1:5001/demo-gyanichacha/asia-south1";

export interface CallableResult {
  status: number;
  body: Record<string, unknown>;
}

const ATTEMPT_TIMEOUT_MS = 60_000;
const RETRY_DELAY_MS = 1_500;

async function invokeOnce(user: User | null, name: string, data: unknown): Promise<CallableResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (user) {
    headers.Authorization = `Bearer ${await user.getIdToken(true)}`;
  }
  const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ data }),
    signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
  });
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) as Record<string, unknown> };
  } catch {
    // Non-JSON response (e.g. emulator load failure page): surface as a
    // synthetic 5xx result so the caller's retry/error handling sees it.
    return { status: res.status >= 400 ? res.status : 500, body: { nonJson: text.slice(0, 200) } };
  }
}

function isTransportFailure(result: CallableResult): boolean {
  if (result.status >= 500 && "nonJson" in result.body) return true;
  return false;
}

export async function callCallable(
  user: User | null,
  name: string,
  data: unknown,
): Promise<CallableResult> {
  try {
    const first = await invokeOnce(user, name, data);
    if (!isTransportFailure(first)) return first;
  } catch {
    // fall through to the single bounded retry
  }
  await new Promise((resolvePromise) => setTimeout(resolvePromise, RETRY_DELAY_MS));
  return invokeOnce(user, name, data);
}
