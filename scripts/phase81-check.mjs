import assert from "node:assert/strict";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
// Run after phase73-check on disposable local emulators only.
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
initializeApp({ projectId: "demo-gyanichacha" });
const db = getFirestore();
const student = "learner6@example.test",
  admin = "admin73@example.test",
  other = "learner2@example.test";
const uid = (await getAuth().getUserByEmail(student)).uid;
const tokens = new Map();
async function call(name, data = {}, email = student, expected = 200) {
  if (!tokens.has(email)) {
    const r = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: "correct-horse-9", returnSecureToken: true }),
      },
    );
    tokens.set(email, (await r.json()).idToken);
  }
  const res = await fetch("http://127.0.0.1:3001/api/backend/" + name, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + tokens.get(email) },
    body: JSON.stringify({ data }),
  });
  const body = await res.json();
  if (expected === 0) return res.status;
  assert.equal(res.status, expected, name + " " + JSON.stringify(body.error));
  return body.result;
}
const curriculumId = "cbse-class-6",
  subjectId = "mathematics",
  topicId = "equivalent";
const scope = { curriculumId, subjectId, topicId, chapterId: "fractions", language: "en" };
const configure = "configureMembership",
  get = "getLearningResource",
  read = "getMembership";
const policy = { premium: true, coins: null, badgeId: null };
const plans = (await call("membershipAdmin", {}, admin)).plans;
assert.equal(plans[1].status, "draft");
const plan = { ...plans[1], status: "active", interval: "quarterly", curriculumId };
await call(configure, { kind: "plan", plan }, student, 403);
await call(configure, { kind: "plan", plan }, admin);
await call(configure, { kind: "plan", plan }, admin, 400);
await call(read, { status: "active" }, student, 400);
console.log("PASS draft defaults, Super Admin, stale plan and forged activation denial");
const fixture = [
  ["lesson", "Fractions on a number line", "संख्या रेखा पर भिन्न"],
  ["video", "Equal parts in everyday life", "दैनिक जीवन में समान भाग"],
  ["note", "Fraction reference sheet", "भिन्न संदर्भ पत्र"],
  ["resource", "Practice with shapes", "आकृतियों के साथ अभ्यास"],
  ["lesson", "Understanding halves", "आधा समझें"],
];
const ids = [];
for (const [i, [type, titleEn, titleHi]] of fixture.entries()) {
  const contentId = "p81-" + i,
    revisionId = contentId + "-r1";
  const d = {
    ...scope,
    contentId,
    revisionId,
    type,
    titleEn,
    titleHi,
    status: "published",
    descriptionEn: "private description",
    externalVideoId: "private-video",
    videoSourceType: "external",
    assetId: null,
    updatedAt: Timestamp.now(),
  };
  await db
    .doc("contentRevisions/" + revisionId)
    .create({ ...d, blocks: [{ type: "paragraph", text: "private lesson" }] });
  await db.doc("publishedContent/" + contentId).create(d);
  ids.push(contentId);
  await call(get, { contentId });
  if (i === 4) continue;
  const payload = {
    kind: "resource",
    version: 0,
    id: revisionId,
    policy: {
      ...policy,
      coins: i === 2 || i === 3 ? 30 : null,
      badgeId: i === 1 || i === 3 ? "first-quiz" : null,
    },
  };
  await call(configure, payload, student, 403);
  await call(configure, { ...payload, policy: { ...policy, badgeId: "invented" } }, admin, 400);
  await call(configure, payload, admin);
  await call(get, { contentId }, student, 403);
}
const match = await call("membershipAdmin", { id: ids[0] }, admin);
assert.equal(match.rows.length, 1);
assert.equal(match.rows[0].policy.premium, true);
const list = await call("getTopicResources", { topicId });
const locked = list.resources.filter((r) => r.locked);
assert.equal(locked.length, 4);
assert(!locked.some((r) => r.required));
assert(!JSON.stringify(locked).includes("private"));
assert(!JSON.stringify(await call(read)).includes("private"));
console.log(
  "PASS free default, locked lesson/video/note/resource payload denial, safe lists and optional progress",
);
const q = (await db.collection("publishedContent").where("type", "==", "question").limit(1).get())
  .docs[0];
const { assessmentId } = await call(
  "createAssessment",
  {
    ...scope,
    titleEn: "Extra fractions practice",
    kind: "practice",
    questions: [{ contentId: q.id, revisionId: q.get("revisionId"), marks: 1 }],
  },
  admin,
);
await call(configure, { kind: "assessment", id: assessmentId, policy, version: 0 }, admin);
await call("publishAssessment", { assessmentId }, admin);
await call("startAssessment", { assessmentId }, student, 403);
const sub = db.doc("memberships/" + uid);
const active = {
  profileId: uid,
  source: "simulation",
  planId: "premium",
  curriculumId,
  status: "active",
  startsAt: Timestamp.fromMillis(Date.now() - 60000),
  expiresAt: Timestamp.fromMillis(Date.now() + 3600000),
};
await sub.create({ ...active, curriculumId: "outside" });
await call(get, { contentId: ids[0] }, student, 403);
await sub.set({ ...active, profileId: "somebody-else" });
await call(get, { contentId: ids[0] }, student, 403);
await sub.set(active);
assert.equal((await call(read)).status, "active");
assert.equal((await call(get, { contentId: ids[0] })).blocks[0].text, "private lesson");
assert.equal((await call(get, { contentId: ids[1] })).video.externalVideoId, "private-video");
const attempt = await call("startAssessment", { assessmentId });
assert(!/correctOptionIds|correctAnswer|explanationEn/.test(JSON.stringify(attempt)));
for (const change of [
  { expiresAt: Timestamp.fromMillis(Date.now() - 1) },
  { status: "cancelled" },
  { status: "revoked" },
]) {
  await sub.set({ ...active, ...change });
  await call(get, { contentId: ids[0] }, student, 403);
  await call(get, { contentId: ids[4] });
  for (const op of ["getAssessmentAttempt", "saveAssessmentAnswers", "submitAssessment"])
    await call(
      op,
      { attemptId: attempt.attemptId, ...(op === "getAssessmentAttempt" ? {} : { answers: {} }) },
      student,
      403,
    );
}
console.log(
  "PASS account/scope, simulation, expiry, cancellation, revocation, pinned answers and attempt gates",
);
const wallet = db.doc("learnerState/" + uid);
await wallet.set({ coinBalance: 40 }, { merge: true });
const spend = (i) => ({ rewardId: "resource:" + ids[i], version: 1 });
await call("redeemReward", spend(2), other, 403);
await call("redeemReward", { ...spend(2), version: 2 }, student, 400);
const results = await Promise.all([2, 2, 3].map((i) => call("redeemReward", spend(i), student, 0)));
assert.deepEqual([...results].sort(), [200, 400, 400]);
assert.equal(results.filter((x) => x === 200).length, 1, JSON.stringify(results));
const won = [2, 2, 3][results.indexOf(200)];
await call("redeemReward", spend(won), student, 400);
assert.equal((await wallet.get()).get("coinBalance"), 10);
await call(get, { contentId: ids[won] });
const grant = db.doc("entitlements/" + uid + "_resource:" + ids[won]);
for (const patch of [
  { profileId: "other" },
  { curriculumId: "outside" },
  { revokedAt: Timestamp.now() },
  { expiresAt: Timestamp.fromMillis(10) },
]) {
  const saved = (await grant.get()).data();
  await grant.update(patch);
  await call(get, { contentId: ids[won] }, student, 403);
  await grant.set(saved);
}
console.log(
  "PASS transaction race, stale price, single debit, duplicate, grant profile/scope, revocation and expiry",
);
const badge = db.doc("achievements/" + uid + "_first-quiz");
await badge.set({ profileId: "other", badgeId: "first-quiz", earnedAt: Timestamp.now() });
await call(get, { contentId: ids[1] }, student, 403);
await badge.update({ profileId: uid });
await call(get, { contentId: ids[1] });
await badge.update({ revokedAt: Timestamp.now() });
await call(get, { contentId: ids[1] }, student, 403);
assert((await call("membershipAdmin", {}, admin)).changes.length >= 6);
console.log("PASS trusted achievement, invalid badge, revocation and history");
