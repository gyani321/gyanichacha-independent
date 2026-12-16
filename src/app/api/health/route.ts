import { NextResponse } from "next/server";

/**
 * Lightweight liveness probe for the hosted runtime (Phase 6.1).
 * Deliberately touches no Firebase/Admin state: it proves the Next.js
 * server process is accepting requests. Readiness of credentials/config
 * is enforced fail-closed by scripts/hosted-server.mjs at startup.
 */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    { status: "ok", runtime: "hosted-spark" },
    { headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
  );
}
