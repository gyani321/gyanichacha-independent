/**
 * Vitest global setup for emulator suites (Phase 5B.1E, KNOWN_ISSUES #38).
 *
 * 1. Waits until the Functions emulator actually serves `healthCheck`
 *    (bounded retries), so suite startup races cannot fail the first test.
 * 2. Warms every exported callable with one unauthenticated request.
 *    Evidence: first-hit cold starts measured 8â€“17s per function on this
 *    workstation and intermittently exceeded 30s test timeouts in the
 *    curriculum boundary tests (Phase 5B.1E run 1: 8 failures, all
 *    cold-start cascades). Warming converts those unpredictable in-test
 *    cold starts into deterministic setup time; assertions are unchanged.
 */
const FUNCTIONS_ORIGIN = "http://127.0.0.1:5001/demo-gyanichacha/asia-south1";
const HEALTH_URL = `${FUNCTIONS_ORIGIN}/healthCheck`;
const MAX_ATTEMPTS = 30;
const ATTEMPT_DELAY_MS = 2_000;

function delay(ms: number): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

async function postCallable(name: string, timeoutMs: number): Promise<boolean> {
  try {
    const response = await fetch(`${FUNCTIONS_ORIGIN}/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data: {} }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Any HTTP response (401/400/403 from auth/validation) proves the
    // worker loaded and handled the request.
    return response.status < 500;
  } catch {
    return false;
  }
}

async function waitForHealthCheck(): Promise<void> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(HEALTH_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: {} }),
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) return;
      lastError = new Error(`healthCheck responded ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await delay(ATTEMPT_DELAY_MS);
  }
  throw new Error(
    `Functions emulator did not become ready after ${MAX_ATTEMPTS} attempts (last error: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }). Is the emulator suite running?`,
  );
}

function callableNames(): string[] {
  try {
    // functions/lib is built by `npm run test:firebase` before vitest runs.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("../../functions/lib/index.js") as Record<string, unknown>;
    return Object.entries(mod)
      .filter(([, value]) => {
        if (typeof value === "function") return true;
        return (
          typeof value === "object" &&
          value !== null &&
          typeof (value as { run?: unknown }).run === "function"
        );
      })
      .map(([name]) => name)
      .filter((name) => name !== "healthCheck");
  } catch {
    return ["listBoards", "listSubjects", "getMyAccount", "getAdminContext"];
  }
}

export default async function setup(): Promise<void> {
  if (process.env.TEST_NEXT_BACKEND === "true") {
    const health = await fetch("http://127.0.0.1:3001/api/health");
    if (!health.ok) throw new Error("Local Next.js server is unavailable");
    return;
  }
  await waitForHealthCheck();

  // Single-process test hosts need no worker warm-up.
  if (process.env.FIREBASE_SKIP_WARMUP === "true") return;
  const names = callableNames();
  let warmed = 0;
  for (const name of names) {
    // One bounded retry absorbs residual first-load failures.
    if (await postCallable(name, 20_000)) {
      warmed += 1;
    } else if (await postCallable(name, 20_000)) {
      warmed += 1;
    }
  }
  console.log(`[global-setup] Functions ready; warmed ${warmed}/${names.length} callables.`);
}
