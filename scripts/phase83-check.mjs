// Run only after phase73-check on a disposable local emulator pair.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { randomUUID as uuid } from "node:crypto";
assert.equal(process.env.GCLOUD_PROJECT, "demo-gyanichacha");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
initializeApp({ projectId: "demo-gyanichacha" });
const db = getFirestore(),
  auth = getAuth(),
  tokens = new Map();
const admin = "admin73@example.test",
  student = "learner6@example.test",
  author = "writer83@example.test",
  editor = "editor83@example.test";
const aid = (await auth.getUserByEmail(admin)).uid,
  uid = (await auth.getUserByEmail(student)).uid;
const scope = { boardId: "cbse", grade: 6, subjectId: "mathematics", curriculumId: "cbse-class-6" };
const context = {
  subjectId: scope.subjectId,
  curriculumId: scope.curriculumId,
  chapterId: "fractions",
  topicId: "equivalent",
  language: "en",
};
const identity = async (email, role) => {
  const { uid } = await auth.createUser({
    email,
    password: "correct-horse-9",
    emailVerified: true,
    displayName: "Studio Author",
  });
  await auth.setCustomUserClaims(uid, { role });
  await db.doc("users/" + uid).create({
    uid,
    email,
    displayName: "Studio Author",
    emailVerified: true,
    role,
    accountStatus: "active",
    accountKind: role,
    preferredInterfaceLanguage: "en",
    preferredContentLanguage: "en",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    schemaVersion: 1,
    authProviders: ["password"],
    adminScopes: [],
  });
  return uid;
};
const writer = await identity(author, "contributor"),
  editorId = await identity(editor, "editor");
const profile = { uid: writer, status: "approved", scopes: [scope], updatedAt: Timestamp.now() };
await db.doc("contributorProfiles/" + writer).create(profile);
await db.doc("contributorApplications/" + writer).create({
  ...profile,
  createdAt: Timestamp.now(),
  email: author,
  displayName: "Studio Author",
  subjectsExpertise: ["Mathematics"],
  preferredClasses: [6],
  biography: "Creates examples and exercises for Class 6 Mathematics.",
});
let requests = 0;
async function call(name, data = {}, email = admin, expected = 200) {
  if (!tokens.has(email)) {
    const r = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: "correct-horse-9", returnSecureToken: true }),
      },
    );
    const { idToken } = await r.json();
    assert(idToken);
    tokens.set(email, idToken);
  }
  // Pace the fixture, leaving the real 180/minute transport limit intact.
  if (requests && requests % 140 === 0) await delay(60500 - (Date.now() % 60000));
  requests++;
  const res = await fetch("http://127.0.0.1:3001/api/backend/" + name, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + tokens.get(email) },
    body: JSON.stringify({ data }),
  });
  const body = await res.json();
  if (expected === 0) return res.status;
  assert.equal(res.status, expected, name + " " + requests + " " + JSON.stringify(body.error));
  return body.result;
}
const create = (data, email = admin, status, requestId = uuid()) =>
  call("createContentRevision", { requestId, ...data }, email, status);
const detail = (revisionId, email = admin, status) =>
  call("getContentRevision", { revisionId }, email, status);
const publish = (revisionId, email = admin, status, expectedVersion) =>
  call(
    "publishRevision",
    { revisionId, ...(expectedVersion ? { expectedVersion } : {}) },
    email,
    status,
  );
const save = (r, data, email = admin, status, mutationId = uuid()) =>
  call(
    "updateContentRevision",
    { ...data, revisionId: r.id, expectedVersion: r.version, mutationId, draftOnly: true },
    email,
    status,
  );
const read = (contentId, status) => call("getLearningResource", { contentId }, student, status);
const raw = async (id) => (await db.doc("contentRevisions/" + id).get()).data();
const grant = (enabled, target = writer) => call("setPublishingAccess", { uid: target, enabled });
const own = "I created and own the examples in this material.";
const lesson = {
  ...context,
  type: "lesson",
  titleEn: "Comparing fractions",
  ownershipDeclaration: own,
  blocks: [{ type: "paragraph", text: "Start with two equal parts." }],
};
const a = await create(lesson);
await publish(a.revisionId, admin, 200, (await detail(a.revisionId)).revision.version);
assert.equal((await read(a.contentId)).blocks[0].text, lesson.blocks[0].text);
await create(lesson, student, 403);
await publish(a.revisionId, student, 403);
await detail(a.revisionId, student, 403);
await call("setPublishingAccess", { uid: writer, enabled: true }, author, 403);
await call("setPublishingAccess", { uid, enabled: true }, admin, 403);
const b = await create({ ...lesson, titleEn: "Fractions in the kitchen" }, author);
const first = (await detail(b.revisionId, author)).revision;
await publish(first.id, author, 403, first.version);
await grant(true);
await call("setContributorScopes", { uid: writer, scopes: [{ ...scope, grade: 5 }] });
await publish(first.id, author, 403, first.version);
await detail(first.id, author, 403);
await call("setContributorScopes", { uid: writer, scopes: [scope] });
await publish(first.id, author, 200, first.version);
await grant(false);
const authorEdit = await save(
  (await detail(first.id, author)).revision,
  { ...lesson, titleEn: "Kitchen fractions" },
  author,
);
await publish(authorEdit.revisionId, author, 403, authorEdit.version);
await grant(true);
await publish(authorEdit.revisionId, author, 200, authorEdit.version);
await call("setContributorStatus", { uid: writer, status: "suspended" });
await detail(authorEdit.revisionId, author, 403);
await call("setContributorStatus", { uid: writer, status: "approved" });
await grant(true, editorId);
assert.equal((await call("getPublishingAccess", {}, editor)).canPublish, true);
await grant(false, editorId);
console.log("PASS 1–5 direct publishing, scope, role, grant, revocation, suspension");
const legacy = [];
for (const [i, name] of [
  "Understanding Fractions",
  "Addition and Subtraction of Fractions",
  "Fractions on a Number Line",
  "xyz",
].entries()) {
  const data =
    i === 3
      ? {
          ...context,
          type: "video",
          videoSourceType: "external",
          externalUrl: "https://youtu.be/abcdefghijk",
          titleEn: name,
          ownershipDeclaration: own,
        }
      : { ...lesson, titleEn: name };
  const row = await create(data);
  legacy.push(row);
  const ref = { revisionId: row.revisionId };
  await call("submitContentForReview", ref);
  if (i > 0) await call("startReview", ref);
  if (i === 2)
    await call("approveRevision", {
      ...ref,
      qualityConfirmed: true,
      comment: "Synthetic review decision",
    });
  if (i === 3)
    await call("requestRevisionChanges", { ...ref, comment: "Review the video description" });
  const old = await raw(row.revisionId);
  assert.equal((await db.doc("publishedContent/" + row.contentId).get()).exists, false);
  await publish(row.revisionId, admin, 200, (await detail(row.revisionId)).revision.version);
  const now = await raw(row.revisionId);
  assert.deepEqual(now.submittedAt, old.submittedAt);
  assert.deepEqual(now.reviewComment, old.reviewComment);
  assert.equal(now.publicationMethod, "direct");
  assert.equal(now.contributorUid, aid);
}
console.log("PASS 6–7 submitted, under review, approved and changes requested, including video");
const pending = await create({ ...lesson, titleEn: "Older submission being corrected" });
const pendingId = { revisionId: pending.revisionId };
await call("submitContentForReview", pendingId);
await call("startReview", pendingId);
const review = (await detail(pending.revisionId)).revision;
assert((await call("listReviewQueue")).items.some((r) => r.id === pending.revisionId));
const pendingEdit = await save(review, { ...lesson, titleEn: "Edited during optional review" });
assert(!(await call("listReviewQueue")).items.some((r) => r.id === pending.revisionId));
await call(
  "approveRevision",
  { ...pendingId, qualityConfirmed: true, comment: "Stale reviewer window" },
  admin,
  400,
);
await publish(pending.revisionId, admin, 400, review.version);
await publish(pendingEdit.revisionId, admin, 200, pendingEdit.version);
const prior = (await detail(pending.revisionId)).revision;
assert.equal(prior.status, "under_review");
assert.equal(prior.reviewerUid, review.reviewerUid);
assert.equal(prior.submittedAt, review.submittedAt);
assert.equal(prior.supersededBy, pendingEdit.revisionId);
assert.equal((await read(pending.contentId)).titleEn, "Edited during optional review");
const ownPublished = (await call("listPublishedContent", {}, author)).items;
assert(ownPublished.length > 0 && ownPublished.every((p) => p.contributorUid === writer));
await call("listPublishedContent", {}, student, 403);
console.log(
  "PASS stale review cannot override a correction, original review preserved, scoped CMS listing",
);
const incomplete = await create({
  ...lesson,
  ownershipDeclaration: "",
  blocks: [],
  draftOnly: true,
});
const draft = (await detail(incomplete.revisionId)).revision;
await publish(draft.id, admin, 400, draft.version);
const change = uuid();
const v = await save(draft, lesson, admin, 200, change);
assert.equal((await save(draft, lesson, admin, 200, change)).revisionId, draft.id);
await save(draft, { ...lesson, titleEn: "Conflicting change" }, admin, 400);
await publish(draft.id, admin, 200, v.version);
const original = await raw(draft.id);
const published = (await detail(draft.id)).revision;
const partial = {
  ...lesson,
  blocks: [...lesson.blocks, { type: "paragraph", text: "This is still private." }],
};
const update = await save(published, partial);
await save(published, { ...partial, titleEn: "Concurrent fork" }, admin, 400);
assert.deepEqual((await read(draft.contentId)).blocks, lesson.blocks);
await detail(update.revisionId, student, 403);
tokens.delete(admin);
const reopened = await detail(update.revisionId);
assert.equal(reopened.revision.blocks[1].text, partial.blocks[1].text);
assert.equal(reopened.revision.liveRevisionId, draft.id);
const list = await call("listContentRevisions", {
  workspace: true,
  status: "changes",
  search: draft.contentId,
});
assert.equal(list.items.length, 1);
assert(list.items[0].hasChanges && list.items[0].id === update.revisionId);
const completed = {
  ...lesson,
  changeSummary: "Completed examples and a practice exercise.",
  blocks: [
    ...lesson.blocks,
    { type: "heading", level: 2, text: "Equal parts" },
    { type: "math", text: "1/2 = 2/4" },
    {
      type: "table",
      rows: [
        ["Parts", "Whole"],
        ["2", "4"],
      ],
    },
    { type: "list", items: ["Draw a rectangle.", "Divide it into four equal pieces."] },
    { type: "link", href: "https://example.test/fractions", text: "Practice" },
  ],
};
const ready = await save(reopened.revision, completed);
assert.equal(ready.revisionId, update.revisionId);
await publish(ready.revisionId, admin, 200, ready.version);
assert.deepEqual((await read(draft.contentId)).blocks, completed.blocks);
assert.deepEqual(await raw(draft.id), original);
console.log(
  "PASS 8–15 and 22–23 private fork, stale writes, retry, table round trip, atomic replacement",
);
const materialIds = [];
for (const [type, resourceKind] of [
  ["note", "revision_notes"],
  ["resource", "formula_sheet"],
]) {
  const input = {
    ...lesson,
    type,
    resourceKind,
    tags: ["fractions"],
    readingMinutes: 4,
    draftOnly: true,
  };
  const saved = await create(input);
  await publish(saved.revisionId, admin, 200, (await detail(saved.revisionId)).revision.version);
  const record = (await detail(saved.revisionId)).revision;
  const revised = await save(record, { ...input, blocks: completed.blocks });
  assert.deepEqual((await read(saved.contentId)).blocks, lesson.blocks);
  await publish(revised.revisionId, admin, 200, revised.version);
  materialIds.push(saved.contentId);
  const result = await read(saved.contentId);
  assert.deepEqual(result.blocks, completed.blocks);
  assert.equal(result.resource.kind, resourceKind);
  assert.equal(result.resource.readingMinutes, 4);
  assert.deepEqual((await detail(revised.revisionId)).revision.tags, ["fractions"]);
}
const mixed = new Set();
let pageToken;
do {
  const result = await call("listContentRevisions", {
    workspace: true,
    types: ["note", "resource"],
    limit: 1,
    ...(pageToken ? { cursor: pageToken } : {}),
  });
  assert(result.items.length <= 1);
  for (const item of result.items) {
    assert(["note", "resource"].includes(item.type));
    assert(!mixed.has(item.contentId));
    mixed.add(item.contentId);
  }
  assert(!result.nextCursor || result.nextCursor !== pageToken);
  pageToken = result.nextCursor;
} while (pageToken);
assert(materialIds.every((id) => mixed.has(id)));
console.log("PASS notes and resources share a single cursor without omissions or repeats");
for (const resourceKind of ["pdf", "summary"]) {
  const item = await create({
    ...lesson,
    type: "resource",
    resourceKind,
    blocks: [],
    draftOnly: true,
  });
  await publish(item.revisionId, admin, 400, (await detail(item.revisionId)).revision.version);
  await read(item.contentId, 404);
}
console.log("PASS text notes and resources, updates, asset and material requirements");
const current = (await detail(ready.revisionId)).revision;
const discard = await save(current, partial);
await call("archiveContentRevision", {
  revisionId: discard.revisionId,
  expectedVersion: discard.version,
  discard: true,
});
assert.equal((await read(draft.contentId)).revisionId, current.id);
await call("unpublishContent", { revisionId: current.id, reason: "Add the missing examples." });
await read(draft.contentId, 404);
const unpub = (await detail(current.id)).revision;
assert.equal(unpub.status, "unpublished");
const repair = await save(unpub, completed);
await publish(repair.revisionId, admin, 200, repair.version);
assert.equal((await read(draft.contentId)).revisionId, repair.revisionId);
await call("unpublishContent", { revisionId: repair.revisionId, reason: "Retire from practice." });
await call("archiveContentRevision", {
  revisionId: repair.revisionId,
  reason: "Retire from practice.",
});
const archived = (await detail(repair.revisionId)).revision;
assert.equal(archived.status, "archived");
const restore = { operation: "restore", revisionId: archived.id };
await call("manageContentDraft", restore, author, 403);
const restored = await call("manageContentDraft", restore);
const resaved = await save((await detail(restored.revisionId)).revision, completed);
await publish(resaved.revisionId, admin, 200, resaved.version);
const fromHistory = await call("manageContentDraft", {
  revisionId: draft.id,
  operation: "history",
});
const recovered = await detail(fromHistory.revisionId);
assert.equal(recovered.history.length, 6);
assert.deepEqual(recovered.revision.blocks, lesson.blocks);
assert.equal((await read(draft.contentId)).revisionId, resaved.revisionId);
console.log("PASS 16–21 discard, unpublish, edit, republish, archive/restore and history fork");
const options = [
  { id: "a", labelEn: "One" },
  { id: "b", labelEn: "Two" },
];
const quiz = [];
for (const [questionType, fields] of Object.entries({
  single_mcq: { options, correctOptionIds: ["a"] },
  multiple_mcq: { options, correctOptionIds: ["a", "b"] },
  true_false: { correctBoolean: false },
  numerical: { acceptedNumeric: 2, tolerance: 0 },
  fill_blank: { acceptedAnswers: ["one"] },
  short_answer: { modelAnswer: "Explain one part of a whole." },
  long_answer: { modelAnswer: "Explain with a diagram and an example." },
})) {
  const input = {
    ...context,
    type: "question",
    titleEn: "Fractions · " + questionType,
    ownershipDeclaration: own,
    statementEn: "Fraction example for " + questionType,
    questionType,
    suggestedMarks: 2,
    explanationEn: "Private explanation",
    ...fields,
  };
  const id = uuid(),
    created = await create(input, admin, 200, id);
  const saved = await save(
    { id: created.revisionId, version: id },
    { ...input, statementEn: "Adjusted " + input.statementEn },
  );
  await publish(saved.revisionId, admin, 200, saved.version);
  if (questionType === "single_mcq") await create(input, admin, 400, id);
  assert(!("modelAnswer" in (await raw(saved.revisionId))));
  const pub = await db.doc("publishedContent/" + created.contentId).get();
  assert(!JSON.stringify(pub.data()).includes("correctOptionIds"));
  const key = await db.doc("questionKeys/" + saved.revisionId).get();
  assert.equal(key.get("revisionId"), saved.revisionId);
  quiz.push({ ...created, input });
}
const [q] = quiz;
const marks = 2;
const question = { contentId: q.contentId, revisionId: q.revisionId, marks };
const set = {
  ...context,
  type: "question_set",
  titleEn: "Fraction practice",
  ownershipDeclaration: own,
  questionItems: [{ questionRevisionId: q.revisionId, marksOverride: 2 }],
};
const draftSet = await create(set);
const selectedSet = (await detail(draftSet.revisionId)).revision;
const savedSet = await save(selectedSet, {
  ...set,
  questionItems: [...set.questionItems, { questionRevisionId: quiz[2].revisionId }],
});
await publish(savedSet.revisionId, admin, 200, savedSet.version);
assert.equal((await raw(savedSet.revisionId)).marksTotal, 4);
const invalid = await create({
  ...q.input,
  statementEn: "Question missing its key",
  correctOptionIds: [],
  draftOnly: true,
});
await publish(invalid.revisionId, admin, 400, (await detail(invalid.revisionId)).revision.version);
console.log("PASS 25,28 seven edited and published question types, set marks, key integrity");
const settings = {
  ...context,
  titleEn: "Equivalent fractions quiz",
  kind: "practice",
  questions: [question],
  resultsMode: "score_only",
  passPercent: 80,
  timeLimitSec: 120,
};
const { assessmentId } = await call("createAssessment", settings);
const getQuiz = async () => (await call("listAdminAssessments", { assessmentId })).items[0];
await call("publishAssessment", { assessmentId });
const start = await call("startAssessment", { assessmentId }, student);
assert(
  !JSON.stringify(start).match(
    /correctOption|modelAnswer|explanation|questionKeys|acceptedNumeric/,
  ),
);
const oldQ = (await detail(q.revisionId)).revision;
const edited = await save(oldQ, { ...q.input, correctOptionIds: ["b"], suggestedMarks: 5 });
await publish(edited.revisionId, admin, 200, edited.version);
const offered = async (id) =>
  (await call("listAvailableAssessments", {}, student)).items.some((row) => row.id === id);
assert.equal(await offered(assessmentId), false);
assert.equal((await call("startAssessment", { assessmentId }, student)).attemptId, start.attemptId);
const definition = {
  ...settings,
  resultsMode: "full",
  passPercent: 60,
  timeLimitSec: 180,
  questions: [{ ...question, revisionId: edited.revisionId, marks: 5 }],
};
const manage = "manageAssessment";
const currentQuiz = await getQuiz();
const saveQuiz = {
  operation: "save",
  assessmentId,
  draft: definition,
  mutationId: uuid(),
  expectedVersion: currentQuiz.version,
};
await call(manage, saveQuiz);
await call(manage, saveQuiz);
await call(manage, { ...saveQuiz, mutationId: uuid() }, admin, 400);
assert.equal((await getQuiz()).questions[0].marks, 2);
await call(manage, { operation: "publish", assessmentId, expectedVersion: saveQuiz.mutationId });
assert(await offered(assessmentId));
const attempt = { attemptId: start.attemptId };
const resumed = await call("getAssessmentAttempt", attempt, student);
assert.equal(resumed.questions[0].revisionId, q.revisionId);
assert.equal(resumed.expiresAtMs, start.expiresAtMs);
const submit = (attemptId, answer) =>
  call("submitAssessment", { attemptId, answers: { [q.contentId]: answer } }, student);
const oldResult = await submit(start.attemptId, "a");
assert.equal(oldResult.grading.scoreAwarded, 2);
assert(!JSON.stringify(oldResult).includes("correctAnswer"));
const second = await call("startAssessment", { assessmentId }, student);
assert.equal(second.questions[0].revisionId, edited.revisionId);
assert.equal((await submit(second.attemptId, "b")).grading.scoreAwarded, 5);
const result = await call("getAssessmentResult", attempt, student);
assert.equal(result.grading.scoreAwarded, 2);
assert.equal(result.resultsMode, "score_only");
const awards = async (id, collection) =>
  (await db.collection(collection).where("profileId", "==", uid).where("relatedId", "==", id).get())
    .size;
assert.equal(await awards(q.contentId, "xpEvents"), 1);
assert.equal(await awards(q.contentId, "coinTransactions"), 1);
const firstMaterial = (await detail(a.revisionId)).revision;
const complete = () =>
  call("updateLearningProgress", { contentId: a.contentId, action: "completed" }, student);
await complete();
const next = await save(firstMaterial, completed);
await publish(next.revisionId, admin, 200, next.version);
assert.notEqual((await read(a.contentId)).progress.state, "completed");
await complete();
for (const collection of ["xpEvents", "coinTransactions"])
  assert.equal(await awards(a.contentId, collection), 1);
console.log(
  "PASS 26–29 pinned grading, results disclosure, timer, key/marks update, XP and coin deduplication",
);
const configure = {
  kind: "resource",
  id: next.revisionId,
  version: 0,
  policy: { premium: true, coins: null, badgeId: null },
};
await call("configureMembership", configure);
await read(a.contentId, 403);
const newer = await save((await detail(next.revisionId)).revision, {
  ...completed,
  titleEn: "Comparing fractions · advanced",
});
await publish(newer.revisionId, admin, 200, newer.version);
await read(a.contentId, 403);
assert((await db.doc("publishedContent/" + a.contentId).get()).get("accessPolicy.premium"));
console.log("PASS 30 premium policy retained");
const report = (item, status = 200) =>
  call(
    "reportContent",
    {
      kind: "resource",
      category: "incomplete",
      description: "Please add another example.",
      ...item,
    },
    student,
    status,
  );
const reportFor = ({ contentId, revisionId }) => ({ contentId, revisionId });
await report({ contentId: a.contentId, revisionId: newer.revisionId }, 403);
await report({ ...reportFor(legacy[0]), revisionId: discard.revisionId }, 404);
await report(reportFor(legacy[0]));
await report(reportFor(legacy[0]), 409);
await report({
  ...attempt,
  kind: "question",
  contentId: q.contentId,
  revisionId: q.revisionId,
  category: "answer",
});
await report({
  ...attempt,
  kind: "assessment",
  contentId: assessmentId,
  revisionId: start.assessmentRevisionId,
  category: "incorrect",
});
await report(reportFor(legacy[1]));
await report(reportFor(legacy[2]));
await report(reportFor(legacy[3]), 429);
await read(legacy[0].contentId);
const moderation = "contentModeration";
await call(moderation, { operation: "list" }, author, 403);
await call(moderation, { operation: "list" }, student, 403);
const reports = async () => (await call(moderation, { operation: "list" })).items;
const initialReports = await reports();
assert.equal(initialReports.length, 5);
assert(!JSON.stringify(initialReports).includes(uid));
const entry = initialReports.find((r) => r.contentId === legacy[0].contentId);
assert.equal((await db.doc("contentReports/" + entry.id).get()).get("reporterUid"), uid);
for (const decision of ["investigating", "corrections", "resolved", "dismissed"]) {
  const row = (await reports()).find(
    (r) =>
      r.id ===
      (decision === "dismissed" ? initialReports.find((r) => r.id !== entry.id).id : entry.id),
  );
  await call(moderation, {
    operation: "decide",
    id: row.id,
    expectedVersion: row.version,
    decision,
    reason: "Synthetic quality check.",
  });
}
console.log(
  "PASS 31–32,36 five reports, duplicate and hourly controls, reporter privacy, legitimate access, four decisions",
);
const writerRevision = (await detail(authorEdit.revisionId)).revision;
const correction = await save(writerRevision, {
  ...lesson,
  titleEn: "Kitchen fractions · corrected",
});
const record = await raw(correction.revisionId);
assert.equal(record.contributorUid, writer);
assert.equal(record.editedBy, aid);
await publish(correction.revisionId, admin, 200, correction.version);
await call("unpublishContent", {
  revisionId: correction.revisionId,
  reason: "Copyright investigation.",
});
await read(b.contentId, 404);
const held = (await detail(correction.revisionId, author)).revision;
assert(held.held && !held.canPublish);
const fixed = await save(held, { ...lesson, titleEn: "Kitchen fractions · new examples" }, author);
await publish(fixed.revisionId, author, 403, fixed.version);
await call(
  moderation,
  { operation: "release", revisionId: fixed.revisionId, reason: "Attempted release" },
  author,
  403,
);
await call(moderation, {
  operation: "release",
  revisionId: fixed.revisionId,
  reason: "Corrections verified.",
});
await publish(fixed.revisionId, author, 200, fixed.version);
const events = (await detail(fixed.revisionId)).events;
assert(events.some((e) => e.action === "content_published" && e.actorUid === writer && e.at));
assert(
  events.some(
    (e) =>
      e.action === "content_revision_updated" &&
      e.actorUid === aid &&
      e.revisionId === correction.revisionId,
  ),
);
assert(
  events.some(
    (e) =>
      e.action === "content_unpublished" &&
      e.reason === "Copyright investigation." &&
      e.actorUid === aid,
  ),
);
assert(
  (await db.collection("auditLogs").where("contentId", "==", b.contentId).get()).docs.some(
    (d) => d.get("method") === "direct",
  ),
);
await save(current, lesson, author, 403);
// Exercise the contributor and admin assessment editor with an owned question.
const writerQ = await create(
  { ...q.input, statementEn: "How many equal parts make up a whole?" },
  author,
);
await publish(
  writerQ.revisionId,
  author,
  200,
  (await detail(writerQ.revisionId, author)).revision.version,
);
const ownDefinition = {
  ...settings,
  titleEn: "Parts of a whole",
  questions: [{ contentId: writerQ.contentId, revisionId: writerQ.revisionId, marks: 3 }],
};
const assessmentDraft = { ...ownDefinition, questions: [], draftOnly: true, requestId: uuid() };
const writerQuiz = (await call("createAssessment", assessmentDraft, author)).assessmentId;
assert.equal((await call("createAssessment", assessmentDraft, author)).assessmentId, writerQuiz);
const writerRead = async (email = author) =>
  await call("listAdminAssessments", { assessmentId: writerQuiz }, email);
const writerAction = async (operation, extra = {}, actor = author, status = 200) => {
  const state = (await writerRead()).items[0];
  return call(
    "manageAssessment",
    { assessmentId: writerQuiz, operation, expectedVersion: state.version, ...extra },
    actor,
    status,
  );
};
await writerAction("publish", {}, author, 400);
await writerAction("save", { mutationId: uuid(), draft: ownDefinition });
await grant(false);
await writerAction("publish", {}, author, 403);
await grant(true);
await writerAction("publish");
assert(await offered(writerQuiz));
const last = (await writerRead()).history[0];
await writerAction("save", { mutationId: uuid(), draft: { ...ownDefinition, passPercent: 91 } });
assert.equal((await writerRead()).items[0].passPercent, 80);
await writerAction("discard");
assert.equal((await writerRead()).items[0].working, null);
await writerAction("unpublish", { reason: "Review for accuracy." }, admin);
assert.equal(await offered(writerQuiz), false);
assert((await writerRead()).items[0].held);
await writerAction("save", { mutationId: uuid(), draft: ownDefinition });
await writerAction("publish", {}, author, 400);
await writerAction("release", { reason: "Author may not clear." }, author, 403);
await writerAction("release", { reason: "Ready after correction." }, admin);
await writerAction("publish");
await writerAction("archive", { reason: "Temporarily retired." });
assert.equal(await offered(writerQuiz), false);
await writerAction("restore");
await writerAction("publish");
await writerAction("restore", { revisionNumber: 1 });
await writerAction("publish");
const writerHistory = (await writerRead()).history;
assert.equal(writerHistory.length, 4);
assert.deepEqual(writerHistory.at(-1), last);
console.log(
  "PASS contributor assessment drafts, revoke, discard, admin hold, archive, restore and history",
);
await call("unpublishContent", { revisionId: edited.revisionId, reason: "Check the answer." });
assert.equal(await offered(assessmentId), false);
await call("startAssessment", { assessmentId }, student, 400);
console.log(
  "PASS 33–38 owner, admin actor, emergency hold, authority, audit, withdrawn question blocks new attempts",
  requests,
);
