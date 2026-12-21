import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

// Offline validation only. Deliberately unusable placeholders, no inherited credentials.
const project = "gyanichacha-913e9";
const env = {
  SystemRoot: process.env.SystemRoot,
  NEXT_PUBLIC_APP_ENV: "staging",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: project,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: project + ".firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: project + ".appspot.com",
  NEXT_PUBLIC_FIREBASE_API_KEY: "placeholder",
  NEXT_PUBLIC_FIREBASE_APP_ID: "placeholder",
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "placeholder",
  FIREBASE_ADMIN_CLIENT_EMAIL: "fixture@" + project + ".iam.gserviceaccount.com",
  FIREBASE_ADMIN_PRIVATE_KEY: generateKeyPairSync("rsa", { modulusLength: 2048 })
    .privateKey.export({ format: "pem", type: "pkcs8" })
    .toString(),
};
const check = (overrides) =>
  spawnSync(process.execPath, ["scripts/hosted-server.mjs", "--check"], {
    env: { ...env, ...overrides },
    timeout: 5000,
    windowsHide: true,
  }).status;
assert.equal(check({}), 0);
for (const key of [
  "TEST_NEXT_BACKEND",
  "REPORT_TEST_MODE",
  "TUTOR_TEST_MODE",
  "BILLING_TEST_MODE",
  "GYANICHACHA_PUBLIC_INDEXING",
  "NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN",
  "NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED",
  "NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED",
  "NEXT_PUBLIC_USE_FIREBASE_EMULATORS",
  "FIRESTORE_EMULATOR_HOST",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_APP_ENV",
])
  assert.equal(check({ [key]: "true" }), 1, key);
assert.equal(check({ FIREBASE_ADMIN_PRIVATE_KEY: "" }), 1);
assert.equal(check({ FIREBASE_ADMIN_PRIVATE_KEY: "truncated" }), 1);
console.log("PASS offline shape and 14 refused configurations");
