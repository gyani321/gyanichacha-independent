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
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { initializeApp as initializeAdminApp, getApps as getAdminApps } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { callCallable } from "./callable-helper";

/**
 * Phase 7 assessment + gamification integration tests (emulator-only):
 * secure delivery (no answer keys), grading, idempotent submission,
 * subjective manual grading, XP/coin ledger dedupe, redemption, timer.
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";
const stamp = Date.now();
const suffix = `${stamp}`;
const password = "correct-horse-9";

let app: FirebaseApp;
let auth: Auth;
let superAdmin: User;
let student: User;
let student2: User;

const CURRICULUM_ID = `assess-curr-${suffix}`;
const SUBJECT_ID = "mathematics";
let assessmentId: string;
let attemptId: string;

async function fetchOobCode(targetEmail: string): Promise<string | null> {
  const res = await fetch(`${AUTH_EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/oobCodes`);
  if (!res.ok) return null;
  const data = (await res.json()) as { oobCodes?: { email?: string; oobCode?: string; code?: string }[] };
  const match = [...(data.oobCodes ?? [])].reverse().find((e) => e.email === targetEmail);
  return match?.oobCode ?? match?.code ?? null;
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
  return callCallable(user, name, data);
}

function resultData(res: CallableResult): Record<string, unknown> {
  return (res.body.result ?? {}) as Record<string, unknown>;
}

function errorStatus(res: CallableResult): string {
  const error = res.body.error as { status?: string } | undefined;
  return error?.status?.toUpperCase().replaceAll("-", "_") ?? `http-${res.status}`;
}

async function seedUserDoc(uid: string, role: string, accountKind: string, index: number, email: string, displayName: string) {
  const adminApp = getAdminApps()[0]!;
  const db = getFirestore(adminApp);
  const base = Date.now() + index * 1000;
  await db.doc(`users/${uid}`).set({
    uid,
    email,
    emailVerified: true,
    displayName,
    role,
    accountKind,
    adminScopes: [],
    accountStatus: "active",
    authProviders: ["password"],
    preferredInterfaceLanguage: "en",
    preferredContentLanguage: "en",
    mfaEnabled: false,
    schemaVersion: 1,
    createdAt: Timestamp.fromMillis(base),
    updatedAt: Timestamp.fromMillis(base),
  });
  await getAdminAuth(adminApp).setCustomUserClaims(uid, { role });
}

async function seedPublishedQuestion(input: {
  slug: string;
  questionType: string;
  statementEn: string;
  options?: { id: string; labelEn: string }[];
  keyData: Record<string, unknown>;
  suggestedMarks: number;
}): Promise<{ contentId: string; revisionId: string }> {
  const adminApp = getAdminApps()[0]!;
  const db = getFirestore(adminApp);
  const contentId = `assess-q-${input.slug}-${suffix}`;
  const revisionId = `${contentId}-r1`;
  const now = Timestamp.now();
  await db.doc(`contentRevisions/${revisionId}`).set({
    contentId,
    revisionId,
    type: "question",
    questionType: input.questionType,
    statementEn: input.statementEn,
    statementHi: null,
    options: input.options ?? [],
    explanationEn: "Because the seeded key says so.",
    explanationHi: null,
    suggestedMarks: input.suggestedMarks,
    titleEn: input.statementEn,
    language: "en",
    curriculumId: CURRICULUM_ID,
    subjectId: SUBJECT_ID,
    chapterId: null,
    topicId: null,
    status: "published",
    ownershipDeclaration: "Seeded assessment fixture question written by the test team.",
    contributorUid: `fixture-author-${stamp}`,
    revisionNumber: 1,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1,
  });
  await db.doc(`questionKeys/${revisionId}`).set({
    revisionId,
    ...input.keyData,
    createdAt: now,
  });
  await db.doc(`publishedContent/${contentId}`).set({
    contentId,
    revisionId,
    type: "question",
    curriculumId: CURRICULUM_ID,
    subjectId: SUBJECT_ID,
    chapterId: null,
    topicId: null,
    boardId: "cbse",
    grade: 6,
    titleEn: input.statementEn,
    titleHi: null,
    language: "en",
    contributorUid: `fixture-author-${stamp}`,
    publishedBy: superAdmin.uid,
    publishedAt: now,
    updatedAt: now,
    schemaVersion: 1,
  });
  return { contentId, revisionId };
}

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      storageBucket: `${PROJECT_ID}.appspot.com`,
      messagingSenderId: "000000000000",
      appId: "1:000000000000:web:assess-test",
    },
    `assess-test-${stamp}`,
  );
  auth = getAuth(app);
  connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });
  await setPersistence(auth, inMemoryPersistence);
  initializeAdminApp({ projectId: PROJECT_ID }, `assess-admin-${stamp}`);

  superAdmin = await registerAndVerify(`assess.super.${suffix}@example.test`);
  student = await registerAndVerify(`assess.student.${suffix}@example.test`);
  student2 = await registerAndVerify(`assess.student2.${suffix}@example.test`);
  await seedUserDoc(superAdmin.uid, "super-admin", "super-admin", 1, superAdmin.email ?? "", "Assess Super");

  const db = getFirestore(getAdminApps()[0]!);
  await db.doc(`curricula/${CURRICULUM_ID}`).set({
    boardId: "cbse",
    grade: 6,
    streamId: null,
    subjectIds: [SUBJECT_ID],
    status: "published",
    visibility: "public",
    titleEn: "Assess Class 6",
    titleHi: null,
    academicYear: "2026-2027",
    version: "test-1",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    schemaVersion: 1,
  });

  // Provision + onboard both students through the real callables.
  for (const u of [student, student2]) {
    const prov = await call(u, "requestAccountProvisioning", { accountType: "adult-learner", adultConfirmed: true });
    expect(prov.status).toBe(200);
    const onboard = await call(u, "completeOnboarding", {
      profile: {
        learningProgram: "school",
        boardId: "cbse",
        grade: 6,
        streamId: null,
        interfaceLanguage: "en",
        contentLanguages: ["en"],
        learningPreferences: [],
      },
    });
    expect(onboard.status).toBe(200);
  }
}, 300_000);

afterAll(async () => {
  await signOut(auth).catch(() => undefined);
  await deleteApp(app).catch(() => undefined);
});

describe("assessment lifecycle", () => {
  test("admin creates + publishes; student lists and starts with sanitized questions", async () => {
    const q1 = await seedPublishedQuestion({
      slug: "mcq",
      questionType: "single_mcq",
      statementEn: "What is 2 + 2?",
      options: [
        { id: "a", labelEn: "4" },
        { id: "b", labelEn: "5" },
      ],
      keyData: { correctOptionIds: ["a"], correctBoolean: null, acceptedNumeric: null, tolerance: null, acceptedAnswers: [], modelAnswer: null },
      suggestedMarks: 2,
    });
    const q2 = await seedPublishedQuestion({
      slug: "num",
      questionType: "numerical",
      statementEn: "What is 6 x 7?",
      keyData: { correctOptionIds: [], correctBoolean: null, acceptedNumeric: 42, tolerance: 0, acceptedAnswers: [], modelAnswer: null },
      suggestedMarks: 3,
    });
    const q3 = await seedPublishedQuestion({
      slug: "short",
      questionType: "short_answer",
      statementEn: "Explain fractions in one sentence.",
      keyData: { correctOptionIds: [], correctBoolean: null, acceptedNumeric: null, tolerance: null, acceptedAnswers: [], modelAnswer: "A fraction is a part of a whole." },
      suggestedMarks: 5,
    });

    const created = await call(superAdmin, "createAssessment", {
      titleEn: "Assess Quiz One",
      kind: "practice",
      curriculumId: CURRICULUM_ID,
      subjectId: SUBJECT_ID,
      questions: [
        { contentId: q1.contentId, revisionId: q1.revisionId, marks: 2 },
        { contentId: q2.contentId, revisionId: q2.revisionId, marks: 3 },
        { contentId: q3.contentId, revisionId: q3.revisionId, marks: 5 },
      ],
      passPercent: 60,
      resultsMode: "full",
    });
    expect(created.status).toBe(200);
    assessmentId = String(resultData(created).assessmentId);
    expect(assessmentId).toBeTruthy();

    const published = await call(superAdmin, "publishAssessment", { assessmentId });
    expect(published.status).toBe(200);

    const available = await call(student, "listAvailableAssessments", {});
    expect(available.status).toBe(200);
    const items = resultData(available).items as { id: string }[];
    expect(items.some((i) => i.id === assessmentId)).toBe(true);

    const started = await call(student, "startAssessment", { assessmentId });
    expect(started.status).toBe(200);
    attemptId = String(resultData(started).attemptId);
    const questions = resultData(started).questions as Record<string, unknown>[];
    expect(questions).toHaveLength(3);
    const serialized = JSON.stringify(questions);
    expect(serialized).not.toContain("correctOptionIds");
    expect(serialized).not.toContain("acceptedNumeric");
    expect(serialized).not.toContain("modelAnswer");
    expect(serialized).not.toContain("Because the seeded key says so.");
  }, 300_000);

  test("save + submit grades objectively, subjective stays pending; duplicate submit is idempotent", async () => {
    const started = await call(student, "getAssessmentAttempt", { attemptId });
    const questions = resultData(started).questions as { contentId: string; questionType: string }[];
    const mcq = questions.find((q) => q.questionType === "single_mcq")!;
    const numerical = questions.find((q) => q.questionType === "numerical")!;
    const subjective = questions.find((q) => q.questionType === "short_answer")!;

    const saved = await call(student, "saveAssessmentAnswers", {
      attemptId,
      answers: { [mcq.contentId]: "a", [numerical.contentId]: 41, [subjective.contentId]: "A fraction is part of a whole." },
      markedForReview: [subjective.contentId],
    });
    expect(saved.status).toBe(200);

    const submitted = await call(student, "submitAssessment", { attemptId });
    expect(submitted.status).toBe(200);
    const grading = resultData(submitted).grading as Record<string, unknown>;
    expect(grading.pendingManual).toBe(true);
    expect(grading.scoreAwarded).toBe(2);
    expect(grading.objectiveMax).toBe(5);
    expect(grading.perQuestion).toContainEqual(
      expect.objectContaining({ contentId: numerical.contentId, correctAnswer: 42 }),
    );

    // Duplicate submission returns the same grading and awards nothing twice.
    const db = getFirestore(getAdminApps()[0]!);
    const xpBefore = (await db.doc(`learnerState/${student.uid}`).get()).data()?.xpTotal ?? 0;
    const again = await call(student, "submitAssessment", {
      attemptId, answers: { [numerical.contentId]: 42 },
    });
    expect(resultData(again).grading).toEqual(grading);
    expect(again.status).toBe(200);
    const xpAfter = (await db.doc(`learnerState/${student.uid}`).get()).data()?.xpTotal ?? 0;
    expect(xpAfter).toBe(xpBefore);
    expect(xpBefore).toBeGreaterThanOrEqual(10);
  }, 300_000);

  test("cross-account access denied; subjective grading completes the result", async () => {
    const cross = await call(student2, "getAssessmentAttempt", { attemptId });
    expect(errorStatus(cross)).toMatch(/PERMISSION_DENIED/);

    const started = await call(student, "getAssessmentAttempt", { attemptId });
    const subjective = (resultData(started).questions as { contentId: string; questionType: string }[]).find(
      (q) => q.questionType === "short_answer",
    )!;
    const graded = await call(superAdmin, "gradeSubjectiveAnswer", {
      attemptId,
      contentId: subjective.contentId,
      marksAwarded: 5,
    });
    expect(graded.status).toBe(200);
    const grading = resultData(graded).grading as Record<string, unknown>;
    expect(grading.pendingManual).toBe(false);
    expect(grading.scoreAwarded).toBe(7);
    expect(grading.passed).toBe(true);

    const result = await call(student, "getAssessmentResult", { attemptId });
    expect(result.status).toBe(200);
    const perQuestion = (resultData(result).grading as Record<string, unknown>).perQuestion as Record<string, unknown>[];
    const subjectiveRow = perQuestion.find((q) => q.contentId === subjective.contentId);
    expect(subjectiveRow?.status).toBe("correct");
    expect(JSON.stringify(perQuestion)).toContain("Because the seeded key says so.");
  }, 300_000);

  test("timed assessment enforces server deadline", async () => {
    const q = await seedPublishedQuestion({
      slug: "timed",
      questionType: "true_false",
      statementEn: "The sky is blue.",
      keyData: { correctOptionIds: [], correctBoolean: true, acceptedNumeric: null, tolerance: null, acceptedAnswers: [], modelAnswer: null },
      suggestedMarks: 1,
    });
    const created = await call(superAdmin, "createAssessment", {
      titleEn: "Timed Quiz",
      kind: "practice",
      curriculumId: CURRICULUM_ID,
      subjectId: SUBJECT_ID,
      questions: [{ contentId: q.contentId, revisionId: q.revisionId, marks: 1 }],
      passPercent: 50,
      timeLimitSec: 1,
      resultsMode: "score_only",
    });
    const timedId = String(resultData(created).assessmentId);
    await call(superAdmin, "publishAssessment", { assessmentId: timedId });
    const started = await call(student, "startAssessment", { assessmentId: timedId });
    expect(started.status).toBe(200);
    const timedAttempt = String(resultData(started).attemptId);
    await new Promise((r) => setTimeout(r, 1600));
    const saved = await call(student, "saveAssessmentAnswers", { attemptId: timedAttempt, answers: {} });
    expect(errorStatus(saved)).toMatch(/FAILED_PRECONDITION/);
    const submitted = await call(student, "submitAssessment", {
      attemptId: timedAttempt, answers: { [q.contentId]: true },
    });
    expect(submitted.status).toBe(200);
    expect(resultData(submitted).lateSubmission).toBe(true);
    // score_only policy: no correct answers exposed in results.
    const grading = resultData(submitted).grading as Record<string, unknown>;
    const perQuestion = grading.perQuestion as Record<string, unknown>[];
    expect(perQuestion[0]).not.toHaveProperty("correctAnswer");
    expect(grading.scoreAwarded).toBe(0);
    expect(perQuestion[0]?.status).toBe("unanswered");
    const retry = await call(student, "submitAssessment", {
      attemptId: timedAttempt, answers: { [q.contentId]: false },
    });
    expect(resultData(retry)).toEqual(resultData(submitted));
  }, 300_000);

  test("gamification summary, redemption dedupe, leaderboard privacy", async () => {
    const summary = await call(student, "getGamificationSummary", {});
    expect(summary.status).toBe(200);
    const data = resultData(summary);
    expect(Number(data.xpTotal)).toBeGreaterThanOrEqual(10);
    expect(Number(data.coinBalance)).toBeGreaterThanOrEqual(2);

    // Check the earned ledger before seeding a larger spending fixture.
    const db = getFirestore(getAdminApps()[0]!);
    const uid = student.uid;
    expect((await db.doc(`achievements/${uid}_first-quiz`).get()).exists).toBe(true);
    const ledger = await db.collection("coinTransactions").where("profileId", "==", uid).get();
    expect(ledger.docs.reduce((sum, row) => sum + Number(row.get("amount")), 0)).toBe(data.coinBalance);
    await db.doc(`learnerState/${student.uid}`).set({ coinBalance: 100, xpTotal: data.xpTotal }, { merge: true });
    const redeemed = await call(student, "redeemReward", { rewardId: "profile-frame" });
    expect(redeemed.status).toBe(200);
    expect(resultData(redeemed).balanceAfter).toBe(80);
    const again = await call(student, "redeemReward", { rewardId: "profile-frame" });
    expect(errorStatus(again)).toMatch(/FAILED_PRECONDITION/);
    const balanceNow = (await db.doc(`learnerState/${student.uid}`).get()).data()?.coinBalance;
    expect(balanceNow).toBe(80);
    expect((await db.doc(`coinTransactions/${uid}_redeem:profile-frame`).get()).data())
      .toMatchObject({ amount: -20, balanceAfter: 80 });
    expect((await db.doc(`entitlements/${uid}_profile-frame`).get()).get("coinsSpent")).toBe(20);

    // Either purchase is affordable, both together are not.
    const ids = ["bonus-practice-set", "explorer-badge-pack"];
    const race = await Promise.all(ids.map((rewardId) => call(student, "redeemReward", { rewardId })));
    expect(race.filter((r) => r.status === 200)).toHaveLength(1);
    const winner = race.findIndex((r) => r.status === 200);
    expect(errorStatus(race[1 - winner]!)).toBe("FAILED_PRECONDITION");
    const remaining = winner === 0 ? 30 : 40;
    expect((await db.doc(`learnerState/${uid}`).get()).data())
      .toMatchObject({ coinBalance: remaining, coinSpentTotal: 100 - remaining });
    expect((await db.doc(`studentProfiles/${uid}`).get()).get("coinBalance")).toBe(remaining);
    for (const [index, id] of ids.entries()) {
      expect((await db.doc(`entitlements/${uid}_${id}`).get()).exists).toBe(index === winner);
      expect((await db.doc(`coinTransactions/${uid}_redeem:${id}`).get()).exists).toBe(index === winner);
    }

    await db.doc(`studentProfiles/${uid}`).update({leaderboardOptIn:true, displayName:"Private Name", anonymousName:"Unsafe Alias"});
    const board = await call(student2, "listLeaderboard", {});
    expect(board.status).toBe(200);
    const boardData = resultData(board);
    const serialized = JSON.stringify(boardData);
    expect(serialized).not.toContain("@example.test");
    const entries = boardData.entries as Record<string, unknown>[];
    expect(serialized).not.toContain(uid);
    expect(serialized).not.toMatch(/Private|Unsafe/);
    expect(entries.some(row=>row.displayName === "Learner 1")).toBe(true);
    expect(entries[0]).toHaveProperty("displayName");
    expect(entries[0]).not.toHaveProperty("email");
  }, 300_000);

  test("rejects all foreign scopes including null stream and class override", async()=>{
    const db=getFirestore(getAdminApps()[0]!);
    const viewer=db.doc(`studentProfiles/${student2.uid}`);
    for(const input of [{boardId:"icse"},{grade:7},{streamId:"commerce"},{learnerId:student.uid}]){
      expect(errorStatus(await call(student2,"listLeaderboard",input))).toBe("PERMISSION_DENIED");
    }
    expect((await call(null,"listLeaderboard",{})).status).toBe(401);
    expect((await call(student2,"listLeaderboard",{global:true})).status).toBe(400);
    await viewer.update({grade:11,streamId:"science"});
    expect((await call(student2,"listLeaderboard",{streamId:null})).status).toBe(403);
    for(const grade of [1,2,3]){
      await viewer.update({grade,streamId:null});
      expect(resultData(await call(student2,"listLeaderboard",{}))).toMatchObject({entries:[],unavailable:"age-group"});
      expect((await call(student2,"listLeaderboard",{grade:6})).status).toBe(403);
    }
    await viewer.update({grade:6});
  });

  test("stale leaderboard stamps cannot expose ineligible learners",async()=>{
    const db=getFirestore(getAdminApps()[0]!);
    const profile=db.doc(`studentProfiles/${student.uid}`);
    const original=(await profile.get()).data()!;
    const state=db.doc(`learnerState/${student.uid}`);
    await state.update({xpTotal:987654});
    for(const patch of [{boardId:"other"},{grade:2},{streamId:"commerce"},{accountKind:"guardian-managed-learner"},{status:"disabled"},{leaderboardOptIn:false}]){
      await profile.set({...original,...patch});
      const board=await call(student2,"listLeaderboard",{});
      expect(board.status).toBe(200);
      expect(JSON.stringify(resultData(board))).not.toContain("987654");
    }
    await profile.set(original);
    await db.doc(`users/${student.uid}`).update({adultConfirmed:false});
    expect((await call(student,"listLeaderboard",{})).status).toBe(403);
    expect(JSON.stringify(resultData(await call(student2,"listLeaderboard",{})))).not.toContain("987654");
  });

  test("bonus access requires the requesting learner's own reward",async()=>{
    const db=getFirestore(getAdminApps()[0]!);
    const q=await seedPublishedQuestion({slug:"bonus",questionType:"numerical",statementEn:"One plus one?",keyData:{acceptedNumeric:2},suggestedMarks:1});
    const input={titleEn:"Bonus practice",kind:"practice",curriculumId:CURRICULUM_ID,subjectId:SUBJECT_ID,questions:[{...q,marks:1}],bonusOnly:true,passPercent:50};
    const unrelated = db.doc(`contentRevisions/${q.revisionId}`);
    await unrelated.update({curriculumId: "other"});
    expect(errorStatus(await call(superAdmin, "createAssessment", input))).toBe("FAILED_PRECONDITION");
    await unrelated.update({curriculumId:CURRICULUM_ID});
    const created=await call(superAdmin,"createAssessment",input);
    expect(created.status).toBe(200);
    const id={assessmentId:resultData(created).assessmentId};
    expect((await call(superAdmin,"publishAssessment",id)).status).toBe(200);
    expect((await call(student2,"startAssessment",id)).status).toBe(403);
    await db.doc(`learnerState/${student2.uid}`).set({coinBalance:50},{merge:true});
    expect((await call(student2,"redeemReward",{rewardId:"bonus-practice-set"})).status).toBe(200);
    expect((await call(student2,"startAssessment",id)).status).toBe(200);
  });

  test("student tokens cannot invoke administrative operations",async()=>{
    for(const name of ["listAdminAssessments","listAdminAttempts","getAdminAttemptDetail","getGamificationConfig","publishAssessment","gradeSubjectiveAnswer","archiveAssessment"]){
      expect((await call(student2,name,{})).status,name).toBe(403);
    }
  });
});
