"use client";

import { useEffect, useState } from "react";

type ProbePhase = "running" | "done";
type RequestOutcome = "success" | "permission-denied" | "failed" | "skipped";

interface ProbeResult {
  phase: ProbePhase;
  authInit: string;
  firestoreInit: string;
  storage: string;
  functions: string;
  requestOutcome: RequestOutcome;
  requestDetail: string;
}

/**
 * Development-only connectivity probe. Separates three facts that are often
 * conflated: (1) the SDK initialized, (2) a network request was attempted,
 * (3) the server answered — with permission-denied meaning "reachable, rules
 * said no", which is the expected state before rules are deployed to the
 * cloud project. No credentials or document contents are ever displayed;
 * the probe reads at most one document id from an empty/public collection.
 */
export function FirebaseProbe() {
  const [result, setResult] = useState<ProbeResult>({
    phase: "running",
    authInit: "initializing…",
    firestoreInit: "initializing…",
    storage: "—",
    functions: "—",
    requestOutcome: "skipped",
    requestDetail: "Probe has not run yet.",
  });

  useEffect(() => {
    let cancelled = false;

    async function run() {
      let authInit = "failed";
      let firestoreInit = "failed";
      let storage = "failed";
      let functions = "failed";
      let requestOutcome: RequestOutcome = "skipped";
      let requestDetail = "Probe did not complete.";

      try {
        const client = await import("@/lib/firebase/client");
        const { getAuth } = await import("firebase/auth");
        const { collection, getDocs, limit, query, where } = await import("firebase/firestore");

        try {
          getAuth(client.getFirebaseApp());
          authInit = "ok";
        } catch (error) {
          authInit = `failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }

        let firestore;
        try {
          firestore = client.getFirebaseFirestore();
          firestoreInit = "ok";
        } catch (error) {
          firestoreInit = `failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }

        try {
          client.getFirebaseStorage();
          storage = "available";
        } catch (error) {
          storage = error instanceof Error ? error.message : "unavailable";
        }

        try {
          client.getFirebaseFunctions();
          functions = "available";
        } catch (error) {
          functions = error instanceof Error ? error.message : "unavailable";
        }

        if (firestore) {
          try {
            const snapshot = await Promise.race([
              // Filters match the public-curriculum rule shape (published + public).
              getDocs(
                query(
                  collection(firestore, "curricula"),
                  where("status", "==", "published"),
                  where("visibility", "==", "public"),
                  limit(1),
                ),
              ),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error("timeout after 10s")), 10_000),
              ),
            ]);
            requestOutcome = "success";
            requestDetail = `Request succeeded (returned ${snapshot.size} document${
              snapshot.size === 1 ? "" : "s"
            } at limit 1). Contents are not shown.`;
          } catch (error) {
            const code =
              error && typeof error === "object" && "code" in error
                ? String((error as { code: unknown }).code)
                : "";
            const message = error instanceof Error ? error.message : "unknown error";
            if (code.includes("permission-denied") || /permission-denied/i.test(message)) {
              requestOutcome = "permission-denied";
              requestDetail =
                "Server reachable; Security Rules denied the read. Expected before authorized " +
                "rules are deployed to this project — this is not a connectivity failure.";
            } else {
              requestOutcome = "failed";
              requestDetail = `Request failed (${code || "no code"}): ${message.slice(0, 160)}`;
            }
          }
        } else {
          requestDetail = "Skipped: Firestore did not initialize.";
        }
      } catch (error) {
        requestDetail = `Probe failed to load the SDK: ${
          error instanceof Error ? error.message.slice(0, 160) : "unknown error"
        }`;
      }

      if (!cancelled) {
        setResult({
          phase: "done",
          authInit,
          firestoreInit,
          storage,
          functions,
          requestOutcome,
          requestDetail,
        });
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const rows: readonly [string, string][] = [
    ["Authentication SDK initialization", result.authInit],
    ["Firestore SDK initialization", result.firestoreInit],
    ["Cloud Storage", result.storage],
    ["Cloud Functions", result.functions],
    ["Analytics collection", "Disabled — never initialized (privacy review pending)"],
    [
      "Firestore read probe (limit 1, contents hidden)",
      result.phase === "running" ? "running…" : result.requestDetail,
    ],
  ];

  return (
    <div className="mt-8 rounded-xl border border-border bg-surface p-5">
      <h2 className="font-display text-lg font-bold text-ink">Live probe (browser)</h2>
      <p className="mt-1 text-xs leading-5 text-muted">
        Runs in this browser only. Initialization, network reachability and rule decisions are
        reported separately. Probe outcome:{" "}
        <strong>
          {result.phase === "running"
            ? "running…"
            : result.requestOutcome === "success"
              ? "request succeeded"
              : result.requestOutcome === "permission-denied"
                ? "reachable — permission denied (expected pre-deployment)"
                : result.requestOutcome}
        </strong>
      </p>
      <dl className="mt-4 space-y-3">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"
          >
            <dt className="text-sm font-semibold text-ink">{label}</dt>
            <dd className="max-w-xl text-sm text-muted sm:text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
