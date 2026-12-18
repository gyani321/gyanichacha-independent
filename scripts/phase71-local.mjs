// Run only inside firebase emulators:exec with firebase.phase71.json.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const env = process.env;
assert.equal(env.GCLOUD_PROJECT, "demo-gyanichacha");
assert.equal(env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
assert(env.FIREBASE_EMULATOR_HUB);
Object.assign(env, {
  FIREBASE_ADMIN_PROJECT_ID: "demo-gyanichacha",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-gyanichacha",
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
  NEXT_PUBLIC_APP_ENV: "development",
  TEST_NEXT_BACKEND: "true",
  FIREBASE_SKIP_WARMUP: "true",
});
const host = "http://127.0.0.1:3001/api/health";
const ping = () => fetch(host, { signal: AbortSignal.timeout(3000) }).catch(() => null);
assert.equal(await ping(), null, "Port 3001 already serves HTTP");
const launch = (...args) => spawn(process.execPath, args, { stdio: "inherit", windowsHide: true });
const server = launch("node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3001");
const closed = once(server, "exit");
try {
  for (let i = 0; i < 60; i++) {
    assert.equal(server.exitCode, null, "Next.js exited during startup");
    if ((await ping())?.ok) break;
    await delay(1000);
  }
  assert((await ping())?.ok, "Next.js health check failed");
  for (const args of [
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "--config",
      "vitest.firebase.config.mts",
      "--maxWorkers=1",
      "tests/firebase/assessments.integration.test.ts",
      "tests/firebase/phase7-awards.test.ts",
      "tests/firebase/phase7-route.test.ts",
    ],
    ["scripts/phase71-check.mjs"],
    [".tmp-assess-probe.mjs"],
  ]) {
    const [code] = await once(launch(...args), "exit");
    assert.equal(code, 0, args[0] + " failed");
  }
} finally {
  if (server.exitCode === null) server.kill();
  await closed;
}
