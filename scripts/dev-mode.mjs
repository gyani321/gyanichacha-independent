/**
 * Cross-platform dev launcher with two explicit, mutually exclusive modes.
 *
 *   node scripts/dev-mode.mjs emulator [port]   .env.local (safe default)
 *   node scripts/dev-mode.mjs cloud    [port]   .env.cloud.local (git-ignored)
 *
 * Both serve port 3001 by default and must never run at the same time.
 * Cloud mode refuses to start without a valid .env.cloud.local — it never
 * silently falls back to emulators, and emulator mode never starts with
 * cloud-dev flags set. Restart the process to switch modes; never reuse a
 * running server for the other backend.
 */
import { existsSync, readFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLOUD_DEV_PROJECT_ID = "gyanichacha-913e9";
const DEMO_PROJECT_ID = "demo-gyanichacha";

function fail(message) {
  console.error(`\n[dev-mode] ${message}\n`);
  process.exit(1);
}

function parseEnvFile(path) {
  const values = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const [requestedMode = "emulator", portArg = "3001"] = process.argv.slice(2);
const port = Number(portArg);
if (!Number.isInteger(port) || port <= 0) {
  fail(`Invalid port "${portArg}".`);
}

let fileValues = {};
let enforced = {};

if (requestedMode === "emulator") {
  const path = resolve(root, ".env.local");
  fileValues = existsSync(path) ? parseEnvFile(path) : {};
  enforced = {
    NEXT_PUBLIC_APP_ENV: "development",
    NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
    NEXT_PUBLIC_FIREBASE_CLOUD_DEV: "false",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: DEMO_PROJECT_ID,
  };
  console.log("[dev-mode] emulator mode (demo-gyanichacha) — safe local default");
} else if (requestedMode === "cloud") {
  const path = resolve(root, ".env.cloud.local");
  if (!existsSync(path)) {
    fail(
      "Missing .env.cloud.local. Copy .env.cloud.example to .env.cloud.local and fill in the " +
        "web values from `npx firebase apps:sdkconfig WEB <app-id> --project gyanichacha-913e9`.",
    );
  }
  fileValues = parseEnvFile(path);

  if (fileValues.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== CLOUD_DEV_PROJECT_ID) {
    fail(
      `Cloud mode requires NEXT_PUBLIC_FIREBASE_PROJECT_ID=${CLOUD_DEV_PROJECT_ID}. ` +
        `Received "${fileValues.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "(unset)"}". Refusing to start.`,
    );
  }
  if (fileValues.NEXT_PUBLIC_APP_ENV !== "development") {
    fail(
      "Cloud mode requires NEXT_PUBLIC_APP_ENV=development in .env.cloud.local. Refusing to start.",
    );
  }
  if (fileValues.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true") {
    fail(
      "Cloud mode requires NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false. Emulator and cloud modes " +
        "must never be combined. Refusing to start.",
    );
  }
  for (const key of [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
  ]) {
    if (!fileValues[key]) {
      fail(`Cloud mode is missing ${key} in .env.cloud.local. Refusing to start (no fallback).`);
    }
  }

  enforced = {
    NEXT_PUBLIC_APP_ENV: "development",
    NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "false",
    NEXT_PUBLIC_FIREBASE_CLOUD_DEV: "true",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: CLOUD_DEV_PROJECT_ID,
  };
  console.log("[dev-mode] cloud-dev mode (gyanichacha-913e9, Spark) — Auth + Firestore only");
} else {
  fail(`Unknown mode "${requestedMode}". Use "emulator" or "cloud".`);
}

const env = { ...process.env, ...fileValues, ...enforced };

// NEXT_PUBLIC_* values are inlined into client chunks at compile time, and
// Turbopack caches them under .next/dev. A cache compiled by the other mode
// would leak the wrong backend into the browser, so always start clean.
rmSync(resolve(root, ".next/dev"), { recursive: true, force: true });

const nextBin = resolve(root, "node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "dev", "-p", String(port)], {
  cwd: root,
  env,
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
