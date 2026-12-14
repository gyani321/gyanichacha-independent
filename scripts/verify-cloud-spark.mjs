/**
 * Read-only real-Firebase connectivity probe (Phase 5J).
 *
 * Parses the git-ignored `.env.cloud.local`, refuses emulator flags, wrong
 * projects and missing config (fail closed), then attempts ONE bounded
 * unauthenticated Firestore read (`boards`, limit 1) and classifies the
 * outcome: ok | permission-denied | not-found | unavailable | timeout |
 * other:<code>. It never writes, never signs in, never creates accounts.
 * A permission-denied result proves network+project reachability with rules
 * denying the read — it is not a failure of connectivity.
 *
 *   node scripts/verify-cloud-spark.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const EXPECTED_PROJECT = "gyanichacha-913e9";

function fail(message) {
  console.error(JSON.stringify({ ok: false, stage: "config", error: message }));
  process.exit(1);
}

const envPath = resolve(root, ".env.cloud.local");
if (!existsSync(envPath)) fail("Missing .env.cloud.local (copy .env.cloud.example first).");

const values = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eq = trimmed.indexOf("=");
  if (eq === -1) continue;
  values[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
}

if (values.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== EXPECTED_PROJECT) {
  fail(`Project lock: expected ${EXPECTED_PROJECT}, got "${values.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "(unset)"}".`);
}
if (values.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" || values.NEXT_PUBLIC_FIREBASE_CLOUD_DEV !== "true") {
  fail("Mode lock: cloud probe requires emulators=false and CLOUD_DEV=true in .env.cloud.local.");
}
for (const key of [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
]) {
  if (!values[key]) fail(`Missing ${key} in .env.cloud.local.`);
}

const { initializeApp } = await import("firebase/app");
const { getFirestore, collection, getDocs, limit, query } = await import("firebase/firestore");

const app = initializeApp({
  apiKey: values.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: values.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: values.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: values.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || undefined,
  messagingSenderId: values.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: values.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const db = getFirestore(app);

function classify(error) {
  const code = String(error?.code ?? "");
  if (code.includes("permission-denied")) return "permission-denied";
  if (code.includes("unavailable") || code.includes("deadline-exceeded")) return "unavailable";
  if (code.includes("not-found")) return "not-found";
  return code ? `other:${code}` : "other:unknown";
}

const TIMEOUT_MS = 20_000;
try {
  const result = await Promise.race([
    getDocs(query(collection(db, "boards"), limit(1))),
    new Promise((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error("probe timeout"), { code: "timeout" })), TIMEOUT_MS),
    ),
  ]);
  console.log(
    JSON.stringify({
      ok: true,
      projectId: EXPECTED_PROJECT,
      mode: "cloud-dev (Spark)",
      emulatorConnections: false,
      probe: "unauthenticated boards limit-1 read",
      outcome: "ok",
      documentsReturned: result.size,
    }),
  );
} catch (error) {
  const outcome = error?.code === "timeout" ? "timeout" : classify(error);
  console.log(
    JSON.stringify({
      ok: outcome === "permission-denied",
      projectId: EXPECTED_PROJECT,
      mode: "cloud-dev (Spark)",
      emulatorConnections: false,
      probe: "unauthenticated boards limit-1 read",
      outcome,
      note:
        outcome === "permission-denied"
          ? "Reachable; current remote rules deny this read (deploy reviewed rules with owner approval to allow reference reads)."
          : "Probe did not complete an authorized read; see outcome.",
    }),
  );
  if (outcome !== "permission-denied") process.exitCode = 1;
} finally {
  const { deleteApp } = await import("firebase/app");
  await deleteApp(app).catch(() => undefined);
}
