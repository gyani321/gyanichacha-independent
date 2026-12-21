import assert from "node:assert/strict";
// Disposable local emulators and local demo backend only.
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
const { initializeApp, getApps } = await import("firebase-admin/app");
const { getAuth } = await import("firebase-admin/auth");
const { getFirestore, Timestamp } = await import("firebase-admin/firestore");
if (!getApps().length) initializeApp({ projectId: "demo-gyanichacha" });
const adminAuth = getAuth();
const db = getFirestore();
const AUTH = "http://127.0.0.1:9099";
const FN = "http://127.0.0.1:3001/api/backend";
const stamp = Date.now();
const password = "correct-horse-9";
const CURRICULUM_ID = `cbse-class-6`;

async function rest(path, body) {
  const r = await fetch(`${AUTH}/${path}?key=demo-api-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}
async function makeVerified(email) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signUp", {
    email,
    password,
    returnSecureToken: true,
  });
  await rest("identitytoolkit.googleapis.com/v1/accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken: signed.idToken,
  });
  const codes = await (
    await fetch(`${AUTH}/emulator/v1/projects/demo-gyanichacha/oobCodes`)
  ).json();
  const m = [...(codes.oobCodes || [])].reverse().find((e) => e.email === email);
  const code = m?.oobCode || m?.code;
  if (code) await rest("identitytoolkit.googleapis.com/v1/accounts:update", { oobCode: code });
  return adminAuth.getUserByEmail(email);
}
async function tokenFor(email) {
  const s = await rest("identitytoolkit.googleapis.com/v1/accounts:signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  });
  return s.idToken;
}
async function call(email, name, data) {
  const token = await tokenFor(email);
  const r = await fetch(`${FN}/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ data }),
  });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}
const errOf = (r) =>
  r.body?.error?.status?.toUpperCase().replaceAll("-", "_") ?? `http-${r.status}`;
const resOf = (r) => r.body?.result ?? {};
async function seedUser(email, role, kind, name) {
  const user = await makeVerified(email);
  await db.doc(`users/${user.uid}`).set({
    uid: user.uid,
    email,
    emailVerified: true,
    displayName: name,
    role,
    accountKind: kind,
    adminScopes: [],
    accountStatus: "active",
    authProviders: ["password"],
    preferredInterfaceLanguage: "en",
    preferredContentLanguage: "en",
    mfaEnabled: false,
    schemaVersion: 1,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  await adminAuth.setCustomUserClaims(user.uid, { role });
  return user;
}
const superEmail = `admin73@example.test`;
assert(
  (await db.collection("users").limit(1).get()).empty,
  "Use fresh, disposable demo emulators only.",
);

const sup = await seedUser(superEmail, "super-admin", "super-admin", "Demo Admin");
for (const [p, d] of Object.entries({
  "boards/cbse": { nameEn: "CBSE", code: "cbse" },
  "subjects/mathematics": { nameEn: "Mathematics" },
  "curricula/cbse-class-6": {
    boardId: "cbse",
    grade: 6,
    subjectIds: ["mathematics"],
    titleEn: "cbse-class-6",
  },
  "chapters/fractions": {
    curriculumId: CURRICULUM_ID,
    subjectId: "mathematics",
    titleEn: "Fractions",
  },
  "topics/equivalent": {
    chapterId: "fractions",
    curriculumId: CURRICULUM_ID,
    titleEn: "Equivalent Fractions",
  },
}))
  await db
    .doc(p)
    .set({
      ...d,
      status: "published",
      visibility: "public",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
const input = {
  type: "question",
  curriculumId: CURRICULUM_ID,
  chapterId: "fractions",
  topicId: "equivalent",
  titleEn: "Introduction to Fractions - Easy",
  language: "en",
  ownershipDeclaration: "OG work by me for Gyanichacha",
  questionType: "single_mcq",
  statementEn:
    "A pizza is divided into 8 equal slices. If 3 slices are eaten, what fraction of the pizza is eaten?",
  suggestedMarks: 1,
  explanationEn: "Three slices out of eight equal slices represent 3/8 of the whole pizza.",
  options: ["3/5", "3/8", "5/8", "8/3"].map((labelEn, i) => ({ id: "abcd"[i], labelEn })),
  correctOptionIds: ["b"],
};

const contributor = "writer" + stamp + "@example.test",
  reviewer = "reviewer" + stamp + "@example.test";
const author = await seedUser(contributor, "contributor", "contributor", "Demo Writer");
const checker = await seedUser(reviewer, "reviewer", "reviewer", "Demo Reviewer");
const invoke = async (name, data, email = superEmail, status = 200) => {
  const r = await call(email, name, data);
  assert.equal(r.status, status, name + " " + errOf(r));
  return resOf(r);
};
const uuid = () => crypto.randomUUID();
const batch = db.batch();
for (let i = 0; i < 101; i++)
  batch.set(db.doc("gradeConfigs/aaa" + i), { boardId: "inactive", grade: 1, status: "inactive" });
batch.set(db.doc("streams/science"), { nameEn: "Science", code: "science", status: "active" });
batch.set(db.doc("contributorProfiles/" + author.uid), {
  status: "approved",
  scopes: [{ boardId: "cbse", grade: 6, subjectId: "mathematics" }],
});
batch.set(db.doc("curricula/outside"), {
  boardId: "cbse",
  grade: 5,
  subjectIds: ["mathematics"],
  status: "published",
});
await batch.commit();
const grades = Array.from({ length: 12 }, (_, i) => i + 1);
for (const grade of grades) {
  const config = { boardId: "cbse", grade, streamIds: grade >= 11 ? ["science"] : [] };
  if (grade === 6) await db.doc("gradeConfigs/cbse_6").set({ ...config, status: "active" });
  const existing = await db
    .collection("gradeConfigs")
    .where("boardId", "==", "cbse")
    .where("grade", "==", grade)
    .get();
  await invoke("createGradeConfig", config, superEmail, existing.empty ? 200 : 409);
}
await invoke("updateGradeConfig", { boardId: "cbse", grade: 6, labelEn: "Class 6" });
const catalogue = await invoke("getOnboardingCatalogue", {});
const cbse = catalogue.gradeConfigs.filter((c) => c.boardId === "cbse");
assert.deepEqual(
  cbse.map((c) => c.grade),
  grades,
);
for (const c of cbse) assert.deepEqual(c.streamIds, c.grade >= 11 ? ["science"] : []);
console.log("PASS classes 1–12, legacy ID, inactive rows, paging and streams without lessons");
const fixturesOnly = process.argv.includes("--phase83-fixtures");
for (const grade of fixturesOnly ? (process.env.P11_MEASURE ? [2,6,8,11] : [2, 6]) : grades) {
  const learner = "learner" + grade + "@example.test";
  await makeVerified(learner);
  await invoke(
    "requestAccountProvisioning",
    { accountType: "adult-learner", adultConfirmed: true },
    learner,
  );
  const profile = {
    learningProgram: "school",
    boardId: "cbse",
    grade,
    streamId: grade >= 11 ? "science" : null,
    interfaceLanguage: "en",
    contentLanguages: ["en"],
    learningPreferences: [],
  };
  await invoke("completeOnboarding", { profile }, learner);
  if (grade === 2)
    assert.deepEqual((await invoke("getMyLearningSubjects", {}, learner)).subjects, []);
}
if (fixturesOnly) {
  // Focused 8.3 runs need the same verified demo accounts and academic records.
  await db.terminate();
  console.log("Prepared isolated CMS and learning fixtures.");
  process.exit(0);
}
console.log("PASS all twelve completed profiles and a learner with no published subjects");
const create = "createContentRevision",
  manage = "manageContentDraft",
  submit = "submitContentForReview",
  approve = "approveRevision",
  start = "startReview",
  publish = "publishRevision",
  archive = "archiveContentRevision",
  update = "updateContentRevision";
const original = { ...input, requestId: uuid() };
const q = await invoke(create, original);
assert.equal((await invoke(create, original)).revisionId, q.revisionId);
await invoke(create, { ...original, requestId: uuid() }, superEmail, 409);
const editVersion=async revisionId=>({mutationId:uuid(),expectedVersion:(await invoke("getContentRevision",{revisionId})).revision.version});
const row = (id) => db.doc("contentRevisions/" + id).get(),
  key = (id) => db.doc("questionKeys/" + id).get();
assert.equal((await row(q.revisionId)).get("subjectId"), "mathematics");
assert.equal((await row(q.revisionId)).get("correctOptionIds"), undefined);
assert((await key(q.revisionId)).exists);
await invoke(archive, { revisionId: q.revisionId });
await invoke(manage, { revisionId: q.revisionId, operation: "restore" }, contributor, 403);
const deny = async (name, data, email = superEmail) => {
  const r = await call(email, name, data);
  assert([400, 403, 409, 412].includes(r.status), name + " " + errOf(r));
};
await deny(publish, { revisionId: q.revisionId });
const restored = await invoke(manage, { revisionId: q.revisionId, operation: "restore" });
const rev = { revisionId: restored.revisionId };
assert.equal((await row(q.revisionId)).get("status"), "archived");
assert.equal((await row(rev.revisionId)).get("status"), "draft");
assert((await key(rev.revisionId)).exists);
await invoke(update, { ...input, ...rev,...await editVersion(rev.revisionId), titleEn: "Edited question" });
await invoke(submit, rev);
await invoke(manage, { ...rev, operation: "withdraw" });
await invoke(update, { ...input, ...rev,...await editVersion(rev.revisionId), titleEn: "Revised question" });
await invoke(submit, rev);
await invoke(start, rev);
await invoke(manage, { ...rev, operation: "withdraw" });
assert.equal((await row(rev.revisionId)).get("reviewerUid"), null);
await invoke(submit, rev);
await invoke(start, rev);
const reason = {
  qualityConfirmed: true,
  comment: "Checked accuracy, attribution and suitability.",
};
await deny(approve, { ...rev, comment: "Checked" });
await deny(approve, { ...rev, qualityConfirmed: true });
await invoke(approve, { ...rev, ...reason });
const logs = await db.collection("auditLogs").where("revisionId", "==", rev.revisionId).get();
assert(
  logs.docs.some(
    (d) =>
      d.get("actorUid") === sup.uid &&
      d.get("selfReviewOverride") &&
      d.get("reason") === reason.comment &&
      d.get("createdAt"),
  ),
);
await invoke(publish, rev);
await deny(update, { ...input, ...rev });
const copy = await invoke(manage, { ...rev, operation: "revise" });
assert.equal((await row(copy.revisionId)).get("selfReviewOverride"), false);
assert.equal((await row(rev.revisionId)).get("status"), "published");
assert.equal((await row(rev.revisionId)).get("titleEn"), "Revised question");
console.log(
  "PASS exact English MCQ, retry, duplicate, keys, archive/restore, edit, withdrawal, review, audited approval, publish and revision",
);
const { options, ...base } = input;
delete base.correctOptionIds;
for (const [questionType, fields] of Object.entries({
  multiple_mcq: { options, correctOptionIds: ["a", "b"] },
  true_false: { correctBoolean: false },
  numerical: { acceptedNumeric: 2, tolerance: 0 },
  fill_blank: { acceptedAnswers: ["one"] },
  short_answer: { modelAnswer: "Sample response." },
  long_answer: { modelAnswer: "Long sample response." },
})) {
  const req = {
    ...base,
    requestId: uuid(),
    questionType,
    statementEn: "Demo " + questionType + " " + stamp,
    ...fields,
  };
  const result = await invoke(create, req);
  assert((await key(result.revisionId)).exists);
}
await deny(create, { ...base, requestId: uuid(), questionType: "numerical" });
const set = await invoke(create, {
  type: "question_set",
  curriculumId: CURRICULUM_ID,
  chapterId: "fractions",
  titleEn: "Demo set",
  requestId: uuid(),
  language: "en",
  ownershipDeclaration: input.ownershipDeclaration,
  questionItems: [{ questionRevisionId: rev.revisionId }],
});
assert(set.revisionId);
for (const name of [submit, start, approve, publish])
  await invoke(name, { revisionId: set.revisionId, ...(name === approve ? reason : {}) });
console.log("PASS all seven types, invalid numeric answer, approved reference in set");
const lesson = {
  type: "lesson",
  curriculumId: CURRICULUM_ID,
  language: "en",
  titleEn: "Understanding Fractions",
  ownershipDeclaration: input.ownershipDeclaration,
  blocks: [{ type: "paragraph", text: "Understanding the parts of a whole." }],
};
await invoke(create, { ...lesson, curriculumId: "outside", requestId: uuid() }, contributor, 403);
const owned = await invoke(create, { ...lesson, requestId: uuid() }, contributor);
const item = { revisionId: owned.revisionId };
await invoke(submit, item, contributor);
await invoke(approve, { ...item, ...reason }, contributor, 403);
await invoke(start, item, superEmail);
await db.doc("users/" + author.uid).update({ role: "reviewer" });
await db.doc("contentRevisions/" + item.revisionId).update({ reviewerUid: author.uid });
await invoke(approve, { ...item, ...reason }, contributor, 403);
await db.doc("contentRevisions/" + item.revisionId).update({ reviewerUid: checker.uid });
await invoke(approve, { ...item, comment: "Checked." }, reviewer);
await invoke(publish, item);
const next = await invoke(manage, { ...item, operation: "revise" });
assert.equal((await row(next.revisionId)).get("status"), "draft");
assert.equal((await row(item.revisionId)).get("status"), "published");
console.log(
  "PASS cross-scope, contributor and reviewer self-approval denied, independent approval and lesson revision",
);

const archived = await invoke(create, { ...lesson, requestId: uuid() });
const originalLesson = { revisionId: archived.revisionId };
await invoke(archive, originalLesson);
const draft = await invoke(manage, { ...originalLesson, operation: "restore" });
const restoredLesson = { revisionId: draft.revisionId };
await invoke(update, {
  ...await editVersion(restoredLesson.revisionId),...restoredLesson,
  ...lesson,
  titleEn: "Understanding Fractions (revised)",
});
await invoke(submit, restoredLesson);
const queue = await invoke("listReviewQueue", {});
assert(
  queue.items.some((i) => i.id === restoredLesson.revisionId && i.isOwnSubmission && i.actionable),
);
await invoke(start, restoredLesson);
await invoke("requestRevisionChanges", { ...restoredLesson, comment: "Check the worked example." });
restoredLesson.revisionId=(await invoke(update, { ...restoredLesson,...await editVersion(restoredLesson.revisionId), ...lesson })).revisionId;
await invoke(submit, restoredLesson);
await invoke(start, restoredLesson);
await invoke(approve, { ...restoredLesson, ...reason });
await invoke(publish, restoredLesson);
assert.equal((await row(archived.revisionId)).get("status"), "archived");
console.log("PASS lesson archive → restore → edit → changes → resubmit → self-approve → publish");
