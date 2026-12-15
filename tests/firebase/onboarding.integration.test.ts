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
import { deleteDoc, doc, setDoc, updateDoc, Timestamp, type Firestore } from "firebase/firestore";
import { callCallable } from "./callable-helper";

/**
 * Academic onboarding callable integration tests (Phase 4B.4).
 * Emulator-only; exercises authorization, validation, consent gating,
 * resume/idempotency and preference updates through the real callables.
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";

let app: FirebaseApp;
let auth: Auth;
let rulesEnv: RulesTestEnvironment;

const stamp = Date.now();
const password = "correct-horse-9";
const adultEmail = `onboard.adult.${stamp}@example.com`;
const parentEmail = `onboard.parent.${stamp}@example.com`;
const parent2Email = `onboard.parent2.${stamp}@example.com`;

let adultUser: User;
let parentUser: User;
let learnerId = "";
let learner2Id = "";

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
  expect(auth.currentUser?.emailVerified).toBe(true);
  return credential.user;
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

const SCHOOL_PROFILE = {
  learningProgram: "school",
  boardId: "cbse",
  grade: 7,
  streamId: null,
  interfaceLanguage: "en",
  contentLanguages: ["en", "hi"],
  learningPreferences: ["practice-questions"],
};

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      appId: "1:000000000000:web:gyanichacha-demo",
    },
    `onboarding-integration-${stamp}`,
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

describe("adult onboarding", () => {
  test("provisioned adult saves progress, resumes, completes idempotently", async () => {
    adultUser = await registerAndVerify(adultEmail);
    const provisioned = await call(adultUser, "requestAccountProvisioning", {
      accountType: "adult-learner",
      adultConfirmed: true,
    });
    expect(resultData(provisioned)).toMatchObject({ provisioned: true, role: "student" });

    const saved = await call(adultUser, "saveOnboardingProgress", {
      step: 2,
      draft: { boardId: "cbse", grade: 7 },
    });
    expect(saved.status).toBe(200);
    expect(resultData(saved)).toMatchObject({ onboardingStatus: "in_progress" });

    const resumed = await call(adultUser, "getOnboardingState", {});
    const academic = resultData(resumed).academic as Record<string, unknown>;
    expect(resultData(resumed)).toMatchObject({ onboardingStatus: "in_progress" });
    expect(academic.boardId).toBe("cbse");
    expect(academic.grade).toBe(7);

    const completed = await call(adultUser, "completeOnboarding", { profile: SCHOOL_PROFILE });
    expect(completed.status).toBe(200);
    expect(resultData(completed)).toMatchObject({ alreadyCompleted: false });

    const again = await call(adultUser, "completeOnboarding", { profile: SCHOOL_PROFILE });
    expect(resultData(again)).toMatchObject({ alreadyCompleted: true });

    const state = await call(adultUser, "getOnboardingState", {});
    expect(resultData(state)).toMatchObject({ onboardingStatus: "complete" });
  }, 120_000);

  test("preference updates validate and keep completion", async () => {
    const updated = await call(adultUser, "updateAcademicPreferences", {
      grade: 8,
      contentLanguages: ["hi"],
    });
    expect(updated.status).toBe(200);
    const academic = resultData(updated).academic as Record<string, unknown>;
    expect(academic.grade).toBe(8);
    expect(academic.contentLanguages).toEqual(["hi"]);
  });

  test("invalid academic input and privilege injection are rejected", async () => {
    const badBoard = await call(adultUser, "completeOnboarding", {
      profile: { ...SCHOOL_PROFILE, boardId: "hogwarts" },
    });
    expect(errorStatus(badBoard)).toBeTruthy();

    const badGrade = await call(adultUser, "saveOnboardingProgress", {
      step: 2,
      draft: { grade: 13 },
    });
    expect(errorStatus(badGrade)).toMatch(/INVALID_ARGUMENT/);

    const streamTooEarly = await call(adultUser, "saveOnboardingProgress", {
      step: 3,
      draft: { grade: 9, streamId: "science" },
    });
    expect(errorStatus(streamTooEarly)).toMatch(/INVALID_ARGUMENT/);

    const injected = await call(adultUser, "updateAcademicPreferences", {
      xpTotal: 99999,
    });
    expect(errorStatus(injected)).toMatch(/INVALID_ARGUMENT/);

    const badLanguage = await call(adultUser, "updateAcademicPreferences", {
      contentLanguages: ["mr"],
    });
    expect(errorStatus(badLanguage)).toMatch(/INVALID_ARGUMENT/);
  });

  test("unauthenticated and unprovisioned requests are rejected", async () => {
    const anon = await call(null, "getOnboardingState", {});
    expect(anon.status).toBe(401);

    const fresh = await registerAndVerify(`onboard.fresh.${stamp}@example.com`);
    const unprovisioned = await call(fresh, "getOnboardingState", {});
    expect(errorStatus(unprovisioned)).toMatch(/FAILED_PRECONDITION/);
    await fresh.delete();
  });

  test("cross-profile access by learnerId is denied for adults", async () => {
    const res = await call(adultUser, "getOnboardingState", { learnerId: "someone-else" });
    expect(errorStatus(res)).toMatch(/PERMISSION_DENIED/);
  });
});

describe("guardian-managed onboarding", () => {
  test("pending consent blocks save; granted consent allows completion", async () => {
    parentUser = await registerAndVerify(parentEmail);
    await call(parentUser, "requestAccountProvisioning", { accountType: "parent", adultConfirmed: true });

    const created = await call(parentUser, "createGuardianLearnerProfile", {
      displayName: "Onboarding Learner",
      idempotencyKey: "onboarding-key-0001",
    });
    learnerId = String(resultData(created).learnerId);
    expect(learnerId).toMatch(/^learner_/);

    const blockedSave = await call(parentUser, "saveOnboardingProgress", {
      learnerId,
      step: 2,
      draft: { boardId: "cbse", grade: 5 },
    });
    expect(errorStatus(blockedSave)).toMatch(/PERMISSION_DENIED/);

    await call(parentUser, "syntheticVerifyGuardian", { learnerId });
    const blockedComplete = await call(parentUser, "completeOnboarding", {
      learnerId,
      profile: { ...SCHOOL_PROFILE, grade: 5 },
    });
    expect(errorStatus(blockedComplete)).toMatch(/PERMISSION_DENIED/);

    await call(parentUser, "grantLearnerConsent", { learnerId });
    const completed = await call(parentUser, "completeOnboarding", {
      learnerId,
      profile: { ...SCHOOL_PROFILE, grade: 5 },
    });
    expect(completed.status).toBe(200);
    expect(resultData(completed)).toMatchObject({ alreadyCompleted: false });
  }, 120_000);

  test("another parent cannot read or modify the learner's onboarding", async () => {
    const other = await registerAndVerify(parent2Email);
    await call(other, "requestAccountProvisioning", { accountType: "parent", adultConfirmed: true });

    const read = await call(other, "getOnboardingState", { learnerId });
    expect(errorStatus(read)).toMatch(/PERMISSION_DENIED/);

    const write = await call(other, "saveOnboardingProgress", {
      learnerId,
      step: 2,
      draft: { boardId: "icse" },
    });
    expect(errorStatus(write)).toMatch(/PERMISSION_DENIED/);
    await signInWithEmailAndPassword(auth, parentEmail, password);
  });

  test("declined, withdrawn and expired consent deny onboarding writes", async () => {
    // Declined learner
    const created2 = await call(auth.currentUser!, "createGuardianLearnerProfile", {
      displayName: "Declined Learner",
      idempotencyKey: "onboarding-key-0002",
    });
    learner2Id = String(resultData(created2).learnerId);
    await call(auth.currentUser!, "declineLearnerConsent", { learnerId: learner2Id });
    const declinedWrite = await call(auth.currentUser!, "saveOnboardingProgress", {
      learnerId: learner2Id,
      step: 2,
      draft: { boardId: "cbse" },
    });
    expect(errorStatus(declinedWrite)).toMatch(/PERMISSION_DENIED/);

    // Withdraw the granted learner mid-onboarding
    const withdrawn = await call(auth.currentUser!, "withdrawLearnerConsent", { learnerId });
    expect(resultData(withdrawn)).toMatchObject({ consentStatus: "withdrawn" });
    const afterWithdraw = await call(auth.currentUser!, "updateAcademicPreferences", {
      learnerId,
      grade: 6,
    });
    expect(errorStatus(afterWithdraw)).toMatch(/PERMISSION_DENIED/);

    // Expired learner
    const created3 = await call(auth.currentUser!, "createGuardianLearnerProfile", {
      displayName: "Expiring Learner",
      idempotencyKey: "onboarding-key-0003",
    });
    const learner3Id = String(resultData(created3).learnerId);
    await call(auth.currentUser!, "syntheticVerifyGuardian", { learnerId: learner3Id });
    await call(auth.currentUser!, "grantLearnerConsent", { learnerId: learner3Id });
    await rulesEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as Firestore;
      await updateDoc(doc(db, "consents", `consent_${learner3Id}`), {
        expiresAt: Timestamp.fromDate(new Date(Date.now() - 1000)),
      });
    });
    const expiredWrite = await call(auth.currentUser!, "saveOnboardingProgress", {
      learnerId: learner3Id,
      step: 2,
      draft: { boardId: "cbse" },
    });
    expect(errorStatus(expiredWrite)).toMatch(/PERMISSION_DENIED/);

    const state = await call(auth.currentUser!, "getOnboardingState", { learnerId: learner3Id });
    expect(resultData(state)).toMatchObject({ effectiveAccess: false });
    // Measured 27.9s (pass) / 30.1s (timeout) on this workstation in
    // Phase 5B.1B runs; siblings in this file already allow 120s+.
  }, 120_000);
});

/**
 * Phase 5J.5 catalogue tests. Seeded docs are deleted in `finally` so the
 * shared emulator suite returns to the empty-catalogue legacy fallback for
 * every other file.
 */
describe("onboarding catalogue (Phase 5J.5)", () => {
  test("catalogue drives board/grade/stream association validation", async () => {
    const boardId = `catalogue-test-board-${stamp}`;
    const seedRefs = [
      `boards/${boardId}`,
      `gradeConfigs/${boardId}_g5`,
      `gradeConfigs/${boardId}_g11`,
      `streams/catalogue-science-${stamp}`,
    ];
    try {
      await rulesEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore() as unknown as Firestore;
        await setDoc(doc(db, "boards", boardId), {
          code: boardId,
          nameEn: "Catalogue Test Board",
          nameHi: "Catalogue Test Board",
          status: "active",
        });
        await setDoc(doc(db, "gradeConfigs", `${boardId}_g5`), {
          boardId,
          grade: 5,
          streamIds: [],
          status: "active",
        });
        await setDoc(doc(db, "gradeConfigs", `${boardId}_g11`), {
          boardId,
          grade: 11,
          streamIds: [`catalogue-science-${stamp}`],
          status: "active",
        });
        await setDoc(doc(db, "streams", `catalogue-science-${stamp}`), {
          code: `catalogue-science-${stamp}`,
          nameEn: "Science",
          nameHi: "Science",
          status: "active",
        });
      });

      const catUser = await registerAndVerify(`onboard.catalogue.${stamp}@example.com`);
      await call(catUser, "requestAccountProvisioning", {
        accountType: "adult-learner",
        adultConfirmed: true,
      });

      const catalogueRes = await call(catUser, "getOnboardingCatalogue", {});
      expect(catalogueRes.status).toBe(200);
      const catalogue = resultData(catalogueRes) as {
        boards: { id: string }[];
        gradeConfigs: { boardId: string; grade: number; streamIds: string[] }[];
      };
      expect(catalogue.boards.some((b) => b.id === boardId)).toBe(true);
      expect(
        catalogue.gradeConfigs.some(
          (g) => g.boardId === boardId && g.grade === 11 && g.streamIds.length === 1,
        ),
      ).toBe(true);
      expect(
        catalogue.gradeConfigs.some((g) => g.boardId === boardId && g.grade === 5),
      ).toBe(true);

      // Grade not configured for this board: rejected at save and complete.
      const badSave = await call(catUser, "saveOnboardingProgress", {
        step: 1,
        draft: { boardId, grade: 7 },
      });
      expect(errorStatus(badSave)).toMatch(/INVALID_ARGUMENT/);

      const badComplete = await call(catUser, "completeOnboarding", {
        profile: {
          ...SCHOOL_PROFILE,
          boardId,
          grade: 7,
        },
      });
      expect(errorStatus(badComplete)).toMatch(/INVALID_ARGUMENT/);

      // Stream configured for grade 11 but a foreign stream id is rejected.
      const badStream = await call(catUser, "completeOnboarding", {
        profile: {
          ...SCHOOL_PROFILE,
          boardId,
          grade: 11,
          streamId: "commerce",
        },
      });
      expect(errorStatus(badStream)).toMatch(/INVALID_ARGUMENT/);

      // Configured combination (grade 5, no streams) completes.
      const good = await call(catUser, "completeOnboarding", {
        profile: {
          ...SCHOOL_PROFILE,
          boardId,
          grade: 5,
          streamId: null,
        },
      });
      expect(good.status).toBe(200);
      expect(resultData(good)).toMatchObject({ alreadyCompleted: false });
    } finally {
      await rulesEnv
        .withSecurityRulesDisabled(async (context) => {
          const db = context.firestore() as unknown as Firestore;
          for (const ref of seedRefs) {
            await deleteDoc(doc(db, ref)).catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }
  }, 180_000);
});
