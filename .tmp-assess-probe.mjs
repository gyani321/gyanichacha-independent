process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
const { initializeApp, getApps } = await import("firebase-admin/app");
const { getAuth } = await import("firebase-admin/auth");
const { getFirestore, Timestamp } = await import("firebase-admin/firestore");
if (!getApps().length) initializeApp({ projectId: "demo-gyanichacha" });
const adminAuth = getAuth();
const db = getFirestore();
const AUTH = "http://127.0.0.1:9099";
const FN = process.env.TEST_NEXT_BACKEND === "true" ? "http://127.0.0.1:3001/api/backend" : "http://127.0.0.1:5001/demo-gyanichacha/asia-south1";
const stamp = Date.now();
const password = "correct-horse-9";
const CURRICULUM_ID = `assess-curr-${stamp}`;
const results = [];
const report = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + String(detail).slice(0, 160) : ""}`); };

async function rest(path, body) {
  const r = await fetch(`${AUTH}/${path}?key=demo-api-key`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
async function makeVerified(email) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signUp", { email, password, returnSecureToken: true });
  await rest("identitytoolkit.googleapis.com/v1/accounts:sendOobCode", { requestType: "VERIFY_EMAIL", idToken: signed.idToken });
  const codes = await (await fetch(`${AUTH}/emulator/v1/projects/demo-gyanichacha/oobCodes`)).json();
  const m = [...(codes.oobCodes || [])].reverse().find((e) => e.email === email);
  const code = m?.oobCode || m?.code;
  if (code) await rest("identitytoolkit.googleapis.com/v1/accounts:update", { oobCode: code });
  return adminAuth.getUserByEmail(email);
}
async function tokenFor(email) {
  const s = await rest("identitytoolkit.googleapis.com/v1/accounts:signInWithPassword", { email, password, returnSecureToken: true });
  return s.idToken;
}
async function call(email, name, data) {
  const token = await tokenFor(email);
  const r = await fetch(`${FN}/${name}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ data }) });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}
const errOf = (r) => r.body?.error?.status?.toUpperCase().replaceAll("-", "_") ?? `http-${r.status}`;
const resOf = (r) => r.body?.result ?? {};
async function seedUser(email, role, kind, name) {
  const user = await makeVerified(email);
  await db.doc(`users/${user.uid}`).set({
    uid: user.uid, email, emailVerified: true, displayName: name, role, accountKind: kind,
    adminScopes: [], accountStatus: "active", authProviders: ["password"],
    preferredInterfaceLanguage: "en", preferredContentLanguage: "en", mfaEnabled: false,
    schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
  });
  await adminAuth.setCustomUserClaims(user.uid, { role });
  return user;
}
const superEmail = `assess.super.${stamp}@example.test`;
const studentEmail = `assess.student.${stamp}@example.test`;
const student2Email = `assess.student2.${stamp}@example.test`;
const sup = await seedUser(superEmail, "super-admin", "super-admin", "Assess Super");
const stu = await makeVerified(studentEmail);
const stu2 = await makeVerified(student2Email);
void sup; void stu2;

await db.doc(`curricula/${CURRICULUM_ID}`).set({
  boardId: "cbse", grade: 6, streamId: null, subjectIds: ["mathematics"], status: "published", visibility: "public",
  titleEn: "Assess Class 6", titleHi: null, academicYear: "2026-2027", version: "probe-1",
  createdAt: Timestamp.now(), updatedAt: Timestamp.now(), schemaVersion: 1,
});
await db.doc("subjects/mathematics").set({
  boardId: "cbse", nameEn: "Mathematics", nameHi: "गणित", slug: "mathematics", order: 1,
  status: "published", visibility: "public", createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
});

async function seedQuestion(slug, questionType, statementEn, options, keyData, suggestedMarks) {
  const contentId = `assess-q-${slug}-${stamp}`;
  const revisionId = `${contentId}-r1`;
  const now = Timestamp.now();
  await db.doc(`contentRevisions/${revisionId}`).set({
    contentId, revisionId, type: "question", questionType, statementEn, statementHi: null,
    options: options ?? [], explanationEn: "Because the seeded key says so.", explanationHi: null,
    suggestedMarks, titleEn: statementEn, language: "en", curriculumId: CURRICULUM_ID,
    subjectId: "mathematics", chapterId: null, topicId: null, status: "published",
    ownershipDeclaration: "Seeded assessment fixture question written by the test team.",
    contributorUid: `fixture-author-${stamp}`, revisionNumber: 1, createdAt: now, updatedAt: now, schemaVersion: 1,
  });
  await db.doc(`questionKeys/${revisionId}`).set({ revisionId, ...keyData, createdAt: now });
  await db.doc(`publishedContent/${contentId}`).set({
    contentId, revisionId, type: "question", curriculumId: CURRICULUM_ID, subjectId: "mathematics",
    chapterId: null, topicId: null, boardId: "cbse", grade: 6, titleEn: statementEn, titleHi: null,
    language: "en", contributorUid: `fixture-author-${stamp}`, publishedBy: sup.uid, publishedAt: now, updatedAt: now, schemaVersion: 1,
  });
  return { contentId, revisionId };
}

for (const email of [studentEmail, student2Email]) {
  const p = await call(email, "requestAccountProvisioning", { accountType: "adult-learner", adultConfirmed: true });
  const o = await call(email, "completeOnboarding", { profile: { learningProgram: "school", boardId: "cbse", grade: 6, streamId: null, interfaceLanguage: "en", contentLanguages: ["en"], learningPreferences: [] } });
  report(`provision+onboard ${email.split("@")[0]}`, p.status === 200 && o.status === 200, `${p.status}/${o.status}`);
}

const q1 = await seedQuestion("mcq", "single_mcq", "What is 2 + 2?", [{ id: "a", labelEn: "4" }, { id: "b", labelEn: "5" }], { correctOptionIds: ["a"], correctBoolean: null, acceptedNumeric: null, tolerance: null, acceptedAnswers: [], modelAnswer: null }, 2);
const q2 = await seedQuestion("num", "numerical", "What is 6 x 7?", null, { correctOptionIds: [], correctBoolean: null, acceptedNumeric: 42, tolerance: 0, acceptedAnswers: [], modelAnswer: null }, 3);
const q3 = await seedQuestion("short", "short_answer", "Explain fractions in one sentence.", null, { correctOptionIds: [], correctBoolean: null, acceptedNumeric: null, tolerance: null, acceptedAnswers: [], modelAnswer: "A fraction is a part of a whole." }, 5);

const created = await call(superEmail, "createAssessment", {
  titleEn: "Assess Quiz One", kind: "practice", curriculumId: CURRICULUM_ID, subjectId: "mathematics",
  questions: [
    { contentId: q1.contentId, revisionId: q1.revisionId, marks: 2 },
    { contentId: q2.contentId, revisionId: q2.revisionId, marks: 3 },
    { contentId: q3.contentId, revisionId: q3.revisionId, marks: 5 },
  ],
  passPercent: 60, resultsMode: "full",
});
report("admin creates assessment", created.status === 200, JSON.stringify(created.body).slice(0, 140));
const assessmentId = resOf(created).assessmentId;
const published = await call(superEmail, "publishAssessment", { assessmentId });
report("admin publishes assessment", published.status === 200, errOf(published));
const available = await call(studentEmail, "listAvailableAssessments", {});
report("student lists available", available.status === 200 && (resOf(available).items ?? []).some((i) => i.id === assessmentId), JSON.stringify(available.body).slice(0, 300));
const started = await call(studentEmail, "startAssessment", { assessmentId });
report("student starts (sanitized)", started.status === 200 && !JSON.stringify(resOf(started).questions ?? []).includes("correctOptionIds") && !JSON.stringify(resOf(started).questions ?? []).includes("modelAnswer"), JSON.stringify(started.body).slice(0, 300));
const attemptId = resOf(started).attemptId;
const questions = resOf(started).questions ?? [];
const mcq = questions.find((q) => q.questionType === "single_mcq");
const numerical = questions.find((q) => q.questionType === "numerical");
const subjective = questions.find((q) => q.questionType === "short_answer");
const saved = await call(studentEmail, "saveAssessmentAnswers", { attemptId, answers: { [mcq.contentId]: "a", [numerical.contentId]: 41, [subjective.contentId]: "A fraction is part of a whole." }, markedForReview: [subjective.contentId] });
report("autosave answers", saved.status === 200, errOf(saved));
const submitted = await call(studentEmail, "submitAssessment", { attemptId });
const grading = resOf(submitted).grading ?? {};
report("submit grades objective, subjective pending", submitted.status === 200 && grading.pendingManual === true && grading.scoreAwarded === 2, JSON.stringify(grading).slice(0, 160));
const xpBefore = (await db.doc(`learnerState/${stu.uid}`).get()).data()?.xpTotal ?? 0;
const dup = await call(studentEmail, "submitAssessment", { attemptId });
const xpAfter = (await db.doc(`learnerState/${stu.uid}`).get()).data()?.xpTotal ?? 0;
report("duplicate submit awards nothing twice", dup.status === 200 && xpAfter === xpBefore && xpBefore >= 10, `xp ${xpBefore}->${xpAfter}`);
const cross = await call(student2Email, "getAssessmentAttempt", { attemptId });
report("cross-account attempt denied", /PERMISSION_DENIED/.test(errOf(cross)), errOf(cross));
const graded = await call(superEmail, "gradeSubjectiveAnswer", { attemptId, contentId: subjective.contentId, marksAwarded: 5 });
const g2 = resOf(graded).grading ?? {};
report("subjective grading completes pass", graded.status === 200 && g2.pendingManual === false && g2.scoreAwarded === 7 && g2.passed === true, JSON.stringify(g2).slice(0, 140));
const result = await call(studentEmail, "getAssessmentResult", { attemptId });
report("full results expose explanations after submit", result.status === 200 && JSON.stringify(resOf(result).grading ?? {}).includes("Because the seeded key says so."));
const summary = await call(studentEmail, "getGamificationSummary", {});
const coins = resOf(summary).coinBalance ?? 0;
report("gamification summary real totals", summary.status === 200 && (resOf(summary).xpTotal ?? 0) >= 10 && coins >= 2, `xp=${resOf(summary).xpTotal} coins=${coins}`);

// Timer: 1s assessment, save after deadline rejected, late submit flagged
const q4 = await seedQuestion("timed", "true_false", "The sky is blue.", null, { correctOptionIds: [], correctBoolean: true, acceptedNumeric: null, tolerance: null, acceptedAnswers: [], modelAnswer: null }, 1);
const timedCreated = await call(superEmail, "createAssessment", { titleEn: "Timed Quiz", kind: "practice", curriculumId: CURRICULUM_ID, subjectId: "mathematics", questions: [{ contentId: q4.contentId, revisionId: q4.revisionId, marks: 1 }], passPercent: 50, timeLimitSec: 1, resultsMode: "score_only" });
const timedId = resOf(timedCreated).assessmentId;
await call(superEmail, "publishAssessment", { assessmentId: timedId });
const timedStart = await call(studentEmail, "startAssessment", { assessmentId: timedId });
const timedAttempt = resOf(timedStart).attemptId;
await new Promise((r) => setTimeout(r, 1600));
const lateSave = await call(studentEmail, "saveAssessmentAnswers", { attemptId: timedAttempt, answers: {} });
report("save after deadline rejected", /FAILED_PRECONDITION/.test(errOf(lateSave)), errOf(lateSave));
const lateSubmit = await call(studentEmail, "submitAssessment", { attemptId: timedAttempt });
report("late submit graded + flagged, score_only hides keys", lateSubmit.status === 200 && resOf(lateSubmit).lateSubmission === true && !JSON.stringify(resOf(lateSubmit).grading ?? {}).includes("correctAnswer"), JSON.stringify(resOf(lateSubmit).grading ?? {}).slice(0, 140));

// Redeem + leaderboard privacy
await db.doc(`learnerState/${stu.uid}`).set({ coinBalance: 100 }, { merge: true });
const redeemed = await call(studentEmail, "redeemReward", { rewardId: "profile-frame" });
report("redeem debits atomically", redeemed.status === 200 && resOf(redeemed).balanceAfter === 80, JSON.stringify(resOf(redeemed)));
const againRedeem = await call(studentEmail, "redeemReward", { rewardId: "profile-frame" });
const balAfter = (await db.doc(`learnerState/${stu.uid}`).get()).data()?.coinBalance;
report("double redeem denied, balance intact", /FAILED_PRECONDITION/.test(errOf(againRedeem)) && balAfter === 80, `balance=${balAfter}`);
await db.doc(`studentProfiles/${stu.uid}`).update({ leaderboardOptIn: true });
const board = await call(student2Email, "listLeaderboard", {});
const boardJson = JSON.stringify(resOf(board));
report("leaderboard scoped + private (no emails)", board.status === 200 && !boardJson.includes("@example.test") && (resOf(board).entries ?? []).length > 0, boardJson.slice(0, 160));

const passed = results.filter(Boolean).length;
console.log(`${passed}/${results.length} assessment probe checks passed`);
process.exit(passed === results.length ? 0 : 1);
