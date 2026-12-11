import { readFileSync } from "node:fs";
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

/**
 * Personalized dashboard callable integration tests (Phase 4B.5).
 * Emulator-only; proves server-side authorization states incl. consent
 * denial and cross-learner isolation.
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";
const FUNCTIONS_BASE = "http://127.0.0.1:5001/demo-gyanichacha/us-central1";

let app: FirebaseApp;
let auth: Auth;
let rulesEnv: RulesTestEnvironment;

const stamp = Date.now();
const password = "correct-horse-9";
const adultEmail = `dash.adult.${stamp}@example.com`;
const parentEmail = `dash.parent.${stamp}@example.com`;
const parent2Email = `dash.parent2.${stamp}@example.com`;

let adultUser: User;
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
      // next
    }
  }
  return null;
}

async function registerAndVerify(email: string): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await sendEmailVerification(credential.user);
  const code = await fetchOobCode(email);
  if (code) {
    await applyActionCode(auth, code);
    await credential.user.reload();
  }
  return credential.user;
}

interface CallableResult {
  status: number;
  body: Record<string, unknown>;
}

async function call(user: User | null, name: string, data: unknown): Promise<CallableResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (user) {
    headers.Authorization = `Bearer ${await user.getIdToken(true)}`;
  }
  const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ data }),
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

function resultData(res: CallableResult): Record<string, unknown> {
  return (res.body.result ?? {}) as Record<string, unknown>;
}

const PROFILE = {
  learningProgram: "school",
  boardId: "cbse",
  grade: 7,
  streamId: null,
  interfaceLanguage: "en",
  contentLanguages: ["en"],
  learningPreferences: [],
};

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      appId: "1:000000000000:web:gyanichacha-demo",
    },
    `dashboard-integration-${stamp}`,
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

describe("personalized dashboard authorization", () => {
  test("unauthenticated requests are rejected", async () => {
    const res = await call(null, "getPersonalizedDashboard", {});
    expect(res.status).toBe(401);
  });

  test("unverified and unprovisioned accounts get discriminated statuses", async () => {
    const unverified = await createUserWithEmailAndPassword(
      auth,
      `dash.unverified.${stamp}@example.com`,
      password,
    );
    const unverifiedRes = await call(unverified.user, "getPersonalizedDashboard", {});
    expect(resultData(unverifiedRes)).toMatchObject({ status: "unverified" });
    await unverified.user.delete();

    const fresh = await registerAndVerify(`dash.fresh.${stamp}@example.com`);
    const freshRes = await call(fresh, "getPersonalizedDashboard", {});
    expect(resultData(freshRes)).toMatchObject({ status: "not-provisioned" });
    await fresh.delete();
  });

  test("provisioned but incomplete onboarding redirects to onboarding state", async () => {
    adultUser = await registerAndVerify(adultEmail);
    await call(adultUser, "requestAccountProvisioning", { accountType: "adult-learner" });
    const res = await call(adultUser, "getPersonalizedDashboard", {});
    expect(resultData(res)).toMatchObject({ status: "onboarding-incomplete" });
  }, 120_000);

  test("completed adult dashboard resolves theme, subjects and zeroed economy", async () => {
    const completed = await call(adultUser, "completeOnboarding", { profile: PROFILE });
    expect(completed.status).toBe(200);

    const res = await call(adultUser, "getPersonalizedDashboard", {});
    expect(res.status).toBe(200);
    const data = resultData(res);
    expect(data).toMatchObject({
      status: "ok",
      kind: "adult",
      grade: 7,
      boardId: "cbse",
      themeId: "knowledge-champions",
      economy: { xpTotal: 0, coinBalance: 0, level: 1 },
    });
    const curriculum = data.curriculum as { available: boolean; subjects: unknown[] };
    expect(curriculum.available).toBe(true);
    expect(curriculum.subjects).toEqual([
      { id: "mathematics", status: "available" },
      { id: "science", status: "available" },
    ]);

    // Adults cannot address another learner's profile.
    const cross = await call(adultUser, "getPersonalizedDashboard", { learnerId: "someone-else" });
    expect(resultData(cross)).toMatchObject({ status: "forbidden" });
  }, 120_000);

  test("guardian consent gates dashboard access across the lifecycle", async () => {
    parentUser = await registerAndVerify(parentEmail);
    await call(parentUser, "requestAccountProvisioning", { accountType: "parent" });

    const noLearner = await call(parentUser, "getPersonalizedDashboard", {});
    expect(resultData(noLearner)).toMatchObject({ status: "learner-required" });

    const created = await call(parentUser, "createGuardianLearnerProfile", {
      displayName: "Dashboard Learner",
      idempotencyKey: "dashboard-key-0001",
    });
    learnerId = String(resultData(created).learnerId);

    const pending = await call(parentUser, "getPersonalizedDashboard", { learnerId });
    expect(resultData(pending)).toMatchObject({ status: "consent-required" });

    await call(parentUser, "syntheticVerifyGuardian", { learnerId });
    const pendingConsent = await call(parentUser, "getPersonalizedDashboard", { learnerId });
    expect(resultData(pendingConsent)).toMatchObject({ status: "consent-required" });

    await call(parentUser, "grantLearnerConsent", { learnerId });
    const incomplete = await call(parentUser, "getPersonalizedDashboard", { learnerId });
    expect(resultData(incomplete)).toMatchObject({ status: "onboarding-incomplete" });

    await call(parentUser, "completeOnboarding", {
      learnerId,
      profile: { ...PROFILE, grade: 2 },
    });
    const ok = await call(parentUser, "getPersonalizedDashboard", { learnerId });
    expect(resultData(ok)).toMatchObject({
      status: "ok",
      kind: "guardian",
      grade: 2,
      themeId: "little-explorers",
    });
    const curriculum = resultData(ok).curriculum as { available: boolean };
    expect(curriculum.available).toBe(false);

    // Cross-parent isolation
    const other = await registerAndVerify(parent2Email);
    await call(other, "requestAccountProvisioning", { accountType: "parent" });
    const cross = await call(other, "getPersonalizedDashboard", { learnerId });
    expect(resultData(cross)).toMatchObject({ status: "forbidden" });
    await signInWithEmailAndPassword(auth, parentEmail, password);

    // Withdrawal denies immediately
    await call(auth.currentUser!, "withdrawLearnerConsent", { learnerId });
    const withdrawn = await call(auth.currentUser!, "getPersonalizedDashboard", { learnerId });
    expect(resultData(withdrawn)).toMatchObject({ status: "consent-required" });
  }, 180_000);

  test("expired consent denies dashboard access", async () => {
    const created = await call(auth.currentUser!, "createGuardianLearnerProfile", {
      displayName: "Expiring Dashboard Learner",
      idempotencyKey: "dashboard-key-0002",
    });
    const expiringId = String(resultData(created).learnerId);
    await call(auth.currentUser!, "syntheticVerifyGuardian", { learnerId: expiringId });
    await call(auth.currentUser!, "grantLearnerConsent", { learnerId: expiringId });
    await call(auth.currentUser!, "completeOnboarding", {
      learnerId: expiringId,
      profile: { ...PROFILE, grade: 5 },
    });

    await rulesEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as Firestore;
      await updateDoc(doc(db, "consents", `consent_${expiringId}`), {
        expiresAt: Timestamp.fromDate(new Date(Date.now() - 1000)),
      });
    });

    const res = await call(auth.currentUser!, "getPersonalizedDashboard", {
      learnerId: expiringId,
    });
    expect(resultData(res)).toMatchObject({ status: "consent-required", consentStatus: "expired" });
  }, 180_000);
});
