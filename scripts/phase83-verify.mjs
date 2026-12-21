// Reproducible, disposable local verification. Run from the repository root.
// No CLI arguments are passed through to the shell. No imports, exports or deployments.
import { spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { openSync, closeSync } from "node:fs";
import assert from "node:assert/strict";

const mode = process.argv[2] ?? "full";
assert(
  [
    "mobile-demo", "mobile", "baseline", "candidate",
    "reporting",
    "tutor",
    "build",
    "full",
    "regression",
    "focused",
    "workflow",
    "browser",
    "author",
    "lesson",
  ].includes(mode),
);
const log = ".tmp83-" + mode + "-" + Date.now() + ".log";
console.log("Local verification log", log);
const fd = openSync(log, "wx");
const env = {
  ...process.env,
  GCLOUD_PROJECT: "demo-gyanichacha",
  FIREBASE_ADMIN_PROJECT_ID: "demo-gyanichacha",
  NEXT_PUBLIC_APP_ENV: "development",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-gyanichacha",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "demo-gyanichacha.appspot.com",
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
  NEXT_TELEMETRY_DISABLED: "1",
  CIRCLE_NODE_TOTAL: "2",
  FIREBASE_CLI_DISABLE_UPDATE_CHECK: "true",
  FIREBASE_SKIP_WARMUP: "true",
  JAVA_TOOL_OPTIONS: "-Xmx320m -XX:ActiveProcessorCount=2",
};
const options = { env, windowsHide: true, stdio: ["ignore", fd, fd] };
try {
  for (const port of [3001, 4400, 8080, 9099, 9150]) {
    await new Promise((resolve, reject) => {
      const server = createServer().once("error", reject);
      server.listen(port, "127.0.0.1", () => server.close(resolve));
    });
  }
  const result =
    mode === "build"
      ? spawnSync("npm run build:hosted", { ...options, shell: true })
      : spawnSync(
          process.execPath,
          [
            "node_modules/firebase-tools/lib/bin/firebase.js",
            "emulators:exec",
            "--only",
            "auth,firestore",
            "--project",
            "demo-gyanichacha",
            "node scripts/phase83-local.mjs " + mode,
          ],
          options,
        );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
  console.log("Exit", process.exitCode, log);
} finally {
  closeSync(fd);
}
