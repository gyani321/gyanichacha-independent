/**
 * Hosted Spark runtime launcher (Phase 6.1) — Render-compatible production
 * server for the trusted Next.js backend on Firebase Spark (no Blaze).
 *
 *   node scripts/hosted-server.mjs        (npm run start:hosted)
 *
 * Fail-closed contract (mirrors the local cloud-dev launcher, but binds
 * 0.0.0.0:$PORT for the hosting platform):
 * - NEXT_PUBLIC_APP_ENV must be exactly "staging" (locked to the Spark
 *   project gyanichacha-913e9 by src/lib/firebase/config.ts).
 * - Emulator mode/flags/hosts must be entirely absent — never demo fallback.
 * - All required NEXT_PUBLIC_FIREBASE_* values (incl. storage bucket name,
 *   used only as configuration identity — Storage operations stay disabled)
 *   must be present (they are inlined at build time).
 * - NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED / _STORAGE_DEPLOYED must not be
 *   "true" in Spark mode.
 * - Admin credentials must be explicitly configured: either
 *   FIREBASE_ADMIN_CLIENT_EMAIL + FIREBASE_ADMIN_PRIVATE_KEY, or
 *   GOOGLE_APPLICATION_CREDENTIALS pointing at an existing secret file
 *   (Render secret file). Partial config fails; ambient host ADC is not
 *   silently trusted.
 * - functions/lib/index.js (shared handlers) must exist (build step).
 * Server-only staging flags are enforced here, never accepted from clients.
 */
import { createPrivateKey } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ID = "gyanichacha-913e9";

function fail(message) {
  console.error(`\n[hosted] ${message}\n`);
  process.exit(1);
}

function validServiceKey(email, pem) {
  if (!email.endsWith("@" + PROJECT_ID + ".iam.gserviceaccount.com")) return false;
  try {
    const key = createPrivateKey(pem.replace(/\\n/g, "\n"));
    return (
      key.asymmetricKeyType === "rsa" && (key.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048
    );
  } catch {
    return false;
  }
}
const env = process.env;
if (
  [
    "TEST_NEXT_BACKEND",
    "TUTOR_TEST_MODE",
    "BILLING_TEST_MODE",
    "REPORT_TEST_MODE",
    "GYANICHACHA_PUBLIC_INDEXING",
  ].some((k) => env[k])
)
  fail("Remove simulation and indexing flags before hosted startup.");

if (env.NEXT_PUBLIC_APP_ENV !== "staging") {
  fail(
    `Hosted Spark runtime requires NEXT_PUBLIC_APP_ENV=staging. ` +
      "The hosted pilot runs against the Spark staging project; production mode requires a separate future project.",
  );
}
if (env.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== PROJECT_ID) {
  fail(`Hosted runtime is pinned to project ${PROJECT_ID}.`);
}
if (env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true") {
  fail("Emulator mode must never be enabled in the hosted runtime.");
}
if (env.NEXT_PUBLIC_FIREBASE_CLOUD_DEV === "true") {
  fail(
    "NEXT_PUBLIC_FIREBASE_CLOUD_DEV is a local-development-only mode. Hosted runtime uses staging cloud mode (leave unset/false).",
  );
}
for (const key of [
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
  "STORAGE_EMULATOR_HOST",
  "FUNCTIONS_EMULATOR",
  "FIREBASE_EMULATOR_HUB",
]) {
  if (env[key]) fail(`Emulator variable ${key} must not be set in the hosted runtime.`);
}
for (const key of [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
]) {
  if (!env[key]?.trim()) {
    fail(`Missing required ${key} (set it at build time and runtime). Refusing to start.`);
  }
}
if (env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED === "true") {
  fail(
    "NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED=true claims deployed Cloud Functions, but this is the Spark Next.js transport runtime. Keep it false until the verified Blaze switch.",
  );
}
if (env.NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED === "true") {
  fail(
    "NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED=true claims verified Cloud Storage, but Spark has no bucket. Keep it false until Blaze activation.",
  );
}

if (env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN) fail("Remove App Check debug configuration.");
if (env.GOOGLE_APPLICATION_CREDENTIALS && env.FIREBASE_ADMIN_CLIENT_EMAIL)
  fail("Choose one Admin credential mechanism.");
const hasClientEmail = Boolean(env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim());
const hasPrivateKey = Boolean(env.FIREBASE_ADMIN_PRIVATE_KEY?.trim());
if (hasClientEmail !== hasPrivateKey) {
  fail(
    "Firebase Admin credentials are partially configured. Provide both FIREBASE_ADMIN_CLIENT_EMAIL " +
      "and FIREBASE_ADMIN_PRIVATE_KEY, or use GOOGLE_APPLICATION_CREDENTIALS with a secret file.",
  );
}
if (!hasClientEmail) {
  const credPath = env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credPath || !existsSync(credPath)) {
    fail(
      "No Firebase Admin credentials found. Set GOOGLE_APPLICATION_CREDENTIALS to a Render secret " +
        "file (dedicated service account, least-privilege) or FIREBASE_ADMIN_CLIENT_EMAIL + " +
        "FIREBASE_ADMIN_PRIVATE_KEY. Refusing to start (no ambient-ADC fallback).",
    );
  }
  // Shape preflight (Phase 6.1 hotfix): a malformed/truncated secret file
  // otherwise surfaces only as opaque auth failures on first request.
  // Checks presence/shape only — never logs values.
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(credPath, "utf8"));
  } catch {
    fail(
      "GOOGLE_APPLICATION_CREDENTIALS file is not valid JSON (stage: credential). " +
        "Re-upload the complete service-account JSON as the Render secret file.",
    );
  }
  const shapeOk =
    parsed &&
    typeof parsed.client_email === "string" &&
    typeof parsed.private_key === "string" &&
    parsed.type === "service_account" &&
    validServiceKey(parsed.client_email, parsed.private_key) &&
    typeof parsed.project_id === "string";
  if (!shapeOk) {
    fail(
      "GOOGLE_APPLICATION_CREDENTIALS file is missing required service-account fields " +
        "(stage: credential). Re-upload the complete JSON key file.",
    );
  }
  if (parsed.project_id !== PROJECT_ID) {
    fail(
      `Service-account file project_id does not match the pinned project ${PROJECT_ID} (stage: credential).`,
    );
  }
} else {
  const key = env.FIREBASE_ADMIN_PRIVATE_KEY ?? "";
  if (!validServiceKey(env.FIREBASE_ADMIN_CLIENT_EMAIL, key)) {
    fail(
      "Invalid Admin credential project or RSA key (stage: credential). " +
        "Paste the complete key with literal \\n escapes, or prefer the secret-file mechanism.",
    );
  }
}

if (!existsSync(resolve(root, "functions/lib/index.js"))) {
  fail(
    "functions/lib/index.js is missing. Run the hosted build first: npm run build:hosted " +
      "(Render build command includes the Functions compile step).",
  );
}

const portRaw = env.PORT ?? "10000";
const port = Number(portRaw);
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  fail(`Invalid PORT.`);
}

if (process.argv.includes("--check")) {
  console.log("PASS hosted configuration shape only");
  process.exit(0);
}
const enforced = {
  GYANICHACHA_PREFLIGHT: "passed",
  FIREBASE_ADMIN_PROJECT_ID: PROJECT_ID,
  GCLOUD_PROJECT: PROJECT_ID,
  GYANICHACHA_CLOUD_STAGING_ENABLED: "true",
  GYANICHACHA_SPARK_BACKEND: "true",
  NEXT_PUBLIC_FIREBASE_CLOUD_DEV: "false",
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "false",
};

console.log(
  `[hosted] GyaniChacha Spark runtime — project ${PROJECT_ID}, staging mode, ` +
    `Next.js trusted backend, Storage disabled, port ${port}`,
);

const nextBin = resolve(root, "node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "start", "-H", "0.0.0.0", "-p", String(port)], {
  cwd: root,
  env: { ...process.env, ...enforced },
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});
