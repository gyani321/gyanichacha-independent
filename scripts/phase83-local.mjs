import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

// Run inside firebase emulators:exec on a fresh, disposable Auth + Firestore pair.
assert.equal(process.env.GCLOUD_PROJECT, "demo-gyanichacha");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
Object.assign(process.env, {
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
  NEXT_PUBLIC_APP_ENV: "development",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-gyanichacha",
  FIREBASE_ADMIN_PROJECT_ID: "demo-gyanichacha",
  TEST_NEXT_BACKEND: "true",
  BILLING_TEST_MODE: "isolated",
});
const launch = (...args) => spawn(process.execPath, args, { stdio: "inherit", windowsHide: true });
const mode = process.argv[2] ?? "full";
if (mode.startsWith("mobile")) delete process.env.BILLING_TEST_MODE;
if (mode === "reporting") process.env.REPORT_TEST_MODE = "isolated";
if (mode === "tutor") process.env.TUTOR_TEST_MODE = "isolated";
assert(
  [
    "mobile-demo","mobile","baseline","candidate",
    "reporting",
    "tutor",
    "full",
    "workflow",
    "browser",
    "regression",
    "focused",
    "author",
    "lesson",
  ].includes(mode),
);
if(["baseline","candidate"].includes(mode)) process.env.P11_MEASURE=mode==="baseline"?"before":"after";
const boot=Date.now();
const server = launch("node_modules/next/dist/bin/next", "start", "-p", "3001", "-H", "127.0.0.1");
async function run(...args) {
  const child = launch(...args);
  const code = await new Promise((resolve) => child.on("exit", resolve));
  if (code !== 0) process.exitCode = 1;
  console.log("Exit", code, args[0]);
  return code === 0;
}
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("Server failed");
    ready = await fetch("http://127.0.0.1:3001/api/health")
      .then((r) => r.ok)
      .catch(() => false);
    if (ready) break;
    await delay(500);
  }
  assert(ready && server.exitCode === null);
  if(process.env.P11_MEASURE)console.log("BOOT ms",Date.now()-boot,"server pid",server.pid);
  // Respect the shared per-client minute window across independent suites.
  const nextWindow = () => delay(60500 - (Date.now() % 60000));
  const focused = [
    "mobile-demo","mobile","baseline","candidate",
    "reporting",
    "tutor",
    "browser",
    "workflow",
    "focused",
    "author",
    "lesson",
  ].includes(mode);
  if (await run("scripts/phase73-check.mjs", ...(focused ? ["--phase83-fixtures"] : []))) {
    if(mode==="mobile"||mode==="mobile-demo"){process.env.P11_MEASURE="mobile";}
    if (process.env.P11_MEASURE) await run("scripts/phase11-check.mjs");
    if(mode==="mobile-demo"&&!process.exitCode){
      const {existsSync}=await import("node:fs");
      console.log("MOBILE READY for up to 20 minutes");
      for(let i=0;i<600 && server.exitCode===null&&!existsSync(".agent-local/stop-mobile");i++)await delay(2000);
    }
    if (mode === "reporting") await run("scripts/phase10-check.mjs");
    if (mode === "tutor") {
      await run("scripts/phase91-check.mjs");
      // The rules suite requires this harness's healthy Next backend during Vitest setup.
      if (process.env.TUTOR_ONLY !== "true")
        await run(
          "node_modules/vitest/vitest.mjs",
          "run",
          "--config",
          "vitest.firebase.config.mts",
          "--maxWorkers=1",
          "--no-file-parallelism",
          "tests/firebase/hosted-denyall.rules.test.ts",
        );
    }
    if (mode === "full" || mode === "regression") {
      await nextWindow();
      await run("scripts/phase81-check.mjs");
      await run("scripts/phase82-check.mjs");
    }
    if (["full", "workflow", "focused"].includes(mode)) {
      if (!focused) await nextWindow();
      await run("scripts/phase83-check.mjs");
    }
    if (mode === "author" || mode === "lesson")
      await run("scripts/phase83-browser.mjs", "--" + mode + "-only");
    if (["full", "browser", "focused"].includes(mode)) {
      if (mode !== "browser") await nextWindow();
      await run("scripts/phase83-browser.mjs");
    }
    if (mode === "full" || mode === "regression") {
      await nextWindow();
      await run(
        "node_modules/vitest/vitest.mjs",
        "run",
        "--config",
        "vitest.firebase.config.mts",
        "--maxWorkers=1",
        "--no-file-parallelism",
        ...[
          "assessments.integration",
          "learning.integration",
          "phase7-awards",
          "phase7-route",
          "hosted-denyall.rules",
        ].map((s) => "tests/firebase/" + s + ".test.ts"),
      );
    }
  }
} finally {
  if (server.exitCode === null) {
    const stopped = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await stopped;
    console.log("Next stopped");
  }
}
