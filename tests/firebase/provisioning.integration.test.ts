import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { initializeApp, deleteApp, type FirebaseApp } from "firebase/app";
import {
  applyActionCode,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, updateDoc, Timestamp, type Firestore } from "firebase/firestore";
import { readFileSync } from "node:fs";
import { callCallable } from "./callable-helper";

/**
 * Provisioning/guardian callable integration tests (Phase 4B.3).
 * Runs against the local Functions + Auth + Firestore emulators only.
 * Callables are invoked over the emulator HTTP endpoint with real ID tokens.
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";

let app: FirebaseApp;
let auth: Auth;
let rulesEnv: RulesTestEnvironment;

const stamp = Date.now();
const parentEmail = `parent.${stamp}@example.com`;
const parent2Email = `parent2.${stamp}@example.com`;
const adultEmail = `adult.${stamp}@example.com`;
const password = "correct-horse-9";

let parentUser: User;
let learnerId = "";

async function fetchOobCode(targetEmail: string): Promise<string | null> {
  const urls = [
    `${AUTH_EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/oobCodes`,
    `${AUTH_EMULATOR_URL}/v1/projects/${PROJECT_ID}/oobCodes`,
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        oobCodes?: { email?: string; oobCode?: string; code?: string }[];
      };
      const match = [...(data.oobCodes ?? [])]
        .reverse()
        .find((entry) => entry.email === targetEmail);
      return match?.oobCode ?? match?.code ?? null;
    } catch {
      // try next
    }
  }
  return null;
}

async function verifyUser(user: User, email: string): Promise<void> {
  await sendEmailVerification(user);
  const code = await fetchOobCode(email);
  if (code) {
    await applyActionCode(auth, code);
    await user.reload();
  }
  expect(auth.currentUser?.emailVerified).toBe(true);
}

interface CallableResult {
  status: number;
  body: Record<string, unknown>;
}

async function call(user: User | null, name: string, data: unknown): Promise<CallableResult> {
  return callCallable(user, name, data);
}

function resultData(res: CallableResult): Record<string, unknown> {
  return (res.body.result ?? {}) as Record<string, unknown>;
}

function errorStatus(res: CallableResult): string {
  const error = res.body.error as { status?: string } | undefined;
  return error?.status ?? `http-${res.status}`;
}

async function registerAndVerify(email: string): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await verifyUser(credential.user, email);
  return credential.user;
}

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      appId: "1:000000000000:web:gyanichacha-demo",
    },
    `provisioning-integration-${stamp}`,
  );
  auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });

  rulesEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"),
    },
  });
});

afterAll(async () => {
  await signOut(auth).catch(() => undefined);
  await deleteApp(app).catch(() => undefined);
  await rulesEnv.cleanup().catch(() => undefined);
});

describe("account provisioning callables", () => {
  test("unauthenticated requests are rejected", async () => {
    const res = await call(null, "requestAccountProvisioning", { accountType: "parent", adultConfirmed: true });
    expect(res.status).toBe(401);
    expect(errorStatus(res)).toMatch(/UNAUTHENTICATED/);
  });

  test("unverified email cannot provision", async () => {
    const credential = await createUserWithEmailAndPassword(
      auth,
      `unverified.${stamp}@example.com`,
      password,
    );
    const res = await call(credential.user, "requestAccountProvisioning", {
      accountType: "parent",
      adultConfirmed: true,
    });
    expect(res.status).toBe(400);
    expect(errorStatus(res)).toMatch(/FAILED_PRECONDITION/);
    await credential.user.delete();
  });

  test("parent provisioning is idempotent and cannot be escalated afterwards", async () => {
    parentUser = await registerAndVerify(parentEmail);
    const first = await call(parentUser, "requestAccountProvisioning", {
      accountType: "parent",
      adultConfirmed: true,
    });
    expect(first.status).toBe(200);
    expect(resultData(first)).toMatchObject({ provisioned: true, role: "parent" });

    const second = await call(parentUser, "requestAccountProvisioning", {
      accountType: "adult-learner",
      adultConfirmed: true,
    });
    expect(second.status).toBe(200);
    expect(resultData(second)).toMatchObject({
      alreadyProvisioned: true,
      provisioned: false,
      role: "parent",
    });
  });

  test("client-supplied privilege fields are rejected", async () => {
    const res = await call(parentUser, "requestAccountProvisioning", {
      accountType: "parent",
      role: "admin",
    });
    expect(res.status).toBe(400);
    expect(errorStatus(res)).toMatch(/INVALID_ARGUMENT/);
  });

  test("new adult provisioning without adult confirmation is rejected (5J.5)", async () => {
    const unconfirmed = await registerAndVerify(`unconfirmed.${stamp}@example.com`);
    const res = await call(unconfirmed, "requestAccountProvisioning", {
      accountType: "adult-learner",
    });
    expect(res.status).toBe(400);
    expect(errorStatus(res)).toMatch(/INVALID_ARGUMENT/);
    await unconfirmed.delete();
  });

  test("adult learner provisioning works for a verified adult", async () => {
    const adult = await registerAndVerify(adultEmail);
    const provisioned = await call(adult, "requestAccountProvisioning", {
      accountType: "adult-learner",
      adultConfirmed: true,
    });
    expect(resultData(provisioned)).toMatchObject({ provisioned: true, role: "student" });

    // A student account cannot use guardian operations.
    const denied = await call(adult, "createGuardianLearnerProfile", {
      displayName: "Should Fail",
      idempotencyKey: "adult-attempt-1",
    });
    expect(errorStatus(denied)).toMatch(/PERMISSION_DENIED/);
    await adult.delete();
  });

  test("learner creation is idempotent and starts without access", async () => {
    const created = await call(parentUser, "createGuardianLearnerProfile", {
      displayName: "Fictional Learner",
      idempotencyKey: "integration-key-0001",
    });
    expect(created.status).toBe(200);
    learnerId = String(resultData(created).learnerId);
    expect(learnerId).toMatch(/^learner_[0-9a-f]{24}$/);

    const again = await call(parentUser, "createGuardianLearnerProfile", {
      displayName: "Fictional Learner",
      idempotencyKey: "integration-key-0001",
    });
    expect(resultData(again)).toMatchObject({ learnerId, created: false });

    const dashboard = await call(parentUser, "getGuardianDashboard", {});
    const learners = resultData(dashboard).learners as Record<string, unknown>[];
    const mine = learners.find((l) => l.learnerId === learnerId);
    expect(mine).toMatchObject({
      consentStatus: "pending_verification",
      effectiveAccess: false,
    });
  });

  test("grant before synthetic verification is rejected", async () => {
    const res = await call(parentUser, "grantLearnerConsent", { learnerId });
    expect(errorStatus(res)).toMatch(/FAILED_PRECONDITION/);
  });

  test("synthetic verification then grant authorizes only this parent's learner", async () => {
    const verified = await call(parentUser, "syntheticVerifyGuardian", { learnerId });
    expect(resultData(verified)).toMatchObject({ consentStatus: "pending_consent" });

    const granted = await call(parentUser, "grantLearnerConsent", { learnerId });
    expect(resultData(granted)).toMatchObject({ consentStatus: "granted" });

    const dashboard = await call(parentUser, "getGuardianDashboard", {});
    const learners = resultData(dashboard).learners as Record<string, unknown>[];
    expect(learners.find((l) => l.learnerId === learnerId)).toMatchObject({
      consentStatus: "granted",
      effectiveAccess: true,
    });

    // A second parent sees none of the first parent's learners.
    const otherParent = await registerAndVerify(parent2Email);
    await call(otherParent, "requestAccountProvisioning", { accountType: "parent", adultConfirmed: true });
    const otherDashboard = await call(otherParent, "getGuardianDashboard", {});
    const otherLearners = resultData(otherDashboard).learners as Record<string, unknown>[];
    expect(otherLearners.some((l) => l.learnerId === learnerId)).toBe(false);

    const forged = await call(otherParent, "withdrawLearnerConsent", { learnerId });
    expect(errorStatus(forged)).toMatch(/PERMISSION_DENIED/);
    await signInWithEmailAndPassword(auth, parentEmail, password);
  });

  test("withdrawal immediately denies effective access", async () => {
    const withdrawn = await call(auth.currentUser!, "withdrawLearnerConsent", { learnerId });
    expect(resultData(withdrawn)).toMatchObject({ consentStatus: "withdrawn" });

    const dashboard = await call(auth.currentUser!, "getGuardianDashboard", {});
    const learners = resultData(dashboard).learners as Record<string, unknown>[];
    expect(learners.find((l) => l.learnerId === learnerId)).toMatchObject({
      consentStatus: "withdrawn",
      effectiveAccess: false,
    });
  });

  test("expired consent denies effective access", async () => {
    const created = await call(auth.currentUser!, "createGuardianLearnerProfile", {
      displayName: "Expiring Learner",
      idempotencyKey: "integration-key-0002",
    });
    const expiringId = String(resultData(created).learnerId);
    await call(auth.currentUser!, "syntheticVerifyGuardian", { learnerId: expiringId });
    await call(auth.currentUser!, "grantLearnerConsent", { learnerId: expiringId });

    await rulesEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as Firestore;
      await updateDoc(doc(db, "consents", `consent_${expiringId}`), {
        expiresAt: Timestamp.fromDate(new Date(Date.now() - 1000)),
      });
    });

    const dashboard = await call(auth.currentUser!, "getGuardianDashboard", {});
    const learners = resultData(dashboard).learners as Record<string, unknown>[];
    expect(learners.find((l) => l.learnerId === expiringId)).toMatchObject({
      consentStatus: "expired",
      effectiveAccess: false,
    });
  });
});
