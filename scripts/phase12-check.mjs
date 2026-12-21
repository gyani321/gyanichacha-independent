import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function syncMobile(session, base, errors) {
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-gyanichacha");
  assert.equal(base, "http://127.0.0.1:3001");
  const identity = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "admin73@example.test",
        password: "correct-horse-9",
        returnSecureToken: true,
      }),
    },
  );
  const { idToken } = await identity.json();
  assert(Boolean(idToken));
  async function call(name, data) {
    const response = await fetch(base + "/api/backend/" + name, {
      method: "POST",
      headers: {
        authorization: "Bearer " + idToken,
        "content-type": "application/json",
        connection: "close",
      },
      body: JSON.stringify({ data }),
    });
    assert.equal(response.status, 200, name);
    return (await response.json()).result;
  }
  const { contentId, revisionId } = await call("createContentRevision", {
    requestId: randomUUID(),
    subjectId: "mathematics",
    curriculumId: "cbse-class-6",
    chapterId: "fractions",
    topicId: "equivalent",
    language: "en",
    type: "lesson",
    titleEn: "Equivalent fractions in daily life",
    ownershipDeclaration: "I created and own the examples in this material.",
    blocks: [
      {
        type: "paragraph",
        text: "Fold a sheet into four equal parts. One half equals two quarters.",
      },
    ],
  });
  const detail = await call("getContentRevision", { revisionId });
  await call("publishRevision", { revisionId, expectedVersion: detail.revision.version });
  const scope = {
    subjectId: "mathematics",
    curriculumId: "cbse-class-6",
    chapterId: "fractions",
    topicId: "equivalent",
    language: "en",
  };
  const protectedIds = [];
  for (const kind of ["premium", "withdrawn"]) {
    const item = await call("createContentRevision", {
      ...scope,
      requestId: randomUUID(),
      type: "lesson",
      titleEn: "Fraction reference " + kind,
      ownershipDeclaration: "I created and own the examples in this material.",
      blocks: [{ type: "paragraph", text: "Restricted fixture for " + kind + " fractions." }],
    });
    const revisionId = item.revisionId;
    const expectedVersion = (await call("getContentRevision", { revisionId })).revision.version;
    await call("publishRevision", { revisionId, expectedVersion });
    if (kind === "premium")
      await call("configureMembership", {
        kind: "resource",
        version: 0,
        id: revisionId,
        policy: { premium: true, coins: null, badgeId: null },
      });
    else
      await call("unpublishContent", { revisionId, reason: "Review the examples for accuracy." });
    protectedIds.push(item.contentId);
  }
  const q = await call("createContentRevision", {
    ...scope,
    requestId: randomUUID(),
    type: "question",
    titleEn: "Folding an equal part",
    ownershipDeclaration: "I created and own the examples in this material.",
    questionType: "single_mcq",
    statementEn: "Which fraction represents two out of four equal parts?",
    explanationEn: "Count the selected parts and the total number of equal parts.",
    options: ["1/4", "2/4", "3/4", "4/4"].map((labelEn, i) => ({ labelEn, id: "abcd"[i] })),
    correctOptionIds: ["b"],
  });
  await call("publishRevision", {
    revisionId: q.revisionId,
    expectedVersion: (await call("getContentRevision", { revisionId: q.revisionId })).revision
      .version,
  });
  const { assessmentId } = await call("createAssessment", {
    ...scope,
    titleEn: "Fold a sheet",
    kind: "practice",
    questions: [{ contentId: q.contentId, revisionId: q.revisionId, marks: 1 }],
  });
  await call("publishAssessment", { assessmentId });
  const page = await session("learner6@example.test", "");
  await page.goto(base + "/en/learn/" + encodeURIComponent(contentId));
  await page.getByRole("button", { name: "Mark as complete" }).click({ timeout: 45000 });
  await page.getByRole("button", { name: "Completed", exact: true }).waitFor({ timeout: 30000 });
  await page.close();
  assert.deepEqual(errors, []);
  console.log("PASS Chrome marked published lesson complete");
  const result = spawnSync(
    process.env.DART_EXE || "dart",
    ["apps/mobile/tool/sync.dart", contentId, ...protectedIds, assessmentId],
    { stdio: "inherit", timeout: 140000, windowsHide: true },
  );
  assert.equal(result.status, 0);
}
