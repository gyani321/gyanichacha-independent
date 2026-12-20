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
import { initializeApp as initializeAdminApp, getApps as getAdminApps } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { callCallable } from "./callable-helper";

/**
 * Phase 6 student learning integration (emulator-only): real CMS publish
 * lifecycle → eligible student delivery, revision isolation, bookmarks,
 * progress aggregation, cross-account denial, unpublish denial.
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";
const stamp = Date.now();
const suffix = `${stamp}`;
const password = "correct-horse-9";

const BOARD_ID = `learn-board-${suffix}`;
const SUBJECT_ID = `learnsubject${suffix}`;
const CURRICULUM_ID = `learn-curr-${suffix}`;
const CHAPTER_ID = `${CURRICULUM_ID}--intro`;
const TOPIC_ID = `${CHAPTER_ID}--basics`;

let app: FirebaseApp;
let auth: Auth;
let superAdmin: User;
let editorUser: User;
let reviewerUser: User;
let studentA: User;
let studentB: User;
let suspendedUser: User;
let lessonContentId = "";
let lessonRevisionId = "";

async function fetchOobCode(targetEmail: string): Promise<string | null> {
  const urls = [
    `${AUTH_EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/oobCodes`,
    `${AUTH_EMULATOR_URL}/v1/projects/${PROJECT_ID}/oobCodes`,
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = (await res.json()) as { oobCodes?: { email?: string; oobCode?: string; code?: string }[] };
      const match = [...(data.oobCodes ?? [])].reverse().find((e) => e.email === targetEmail);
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
  return callCallable(user, name, data);
}
function resultData(res: CallableResult): Record<string, unknown> {
  return (res.body.result ?? {}) as Record<string, unknown>;
}
function errorStatus(res: CallableResult): string {
  const error = res.body.error as { status?: string } | undefined;
  return error?.status?.toUpperCase().replaceAll("-", "_") ?? `http-${res.status}`;
}

async function seedUserDoc(uid: string, role: string, accountKind: string, status = "active") {
  const db = getFirestore(getAdminApps()[0]!);
  const now = Timestamp.now();
  await db.doc(`users/${uid}`).set({
    uid,
    email: "seeded@example.test",
    emailVerified: true,
    displayName: `Seed ${role}`,
    role,
    accountKind,
    adminScopes: [],
    accountStatus: status,
    authProviders: ["password"],
    preferredInterfaceLanguage: "en",
    preferredContentLanguage: "en",
    mfaEnabled: false,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
  });
  await getAdminAuth(getAdminApps()[0]!).setCustomUserClaims(uid, { role });
}

async function provisionAndOnboard(user: User, grade: number) {
  const provisioned = await call(user, "requestAccountProvisioning", {
    accountType: "adult-learner",
    adultConfirmed: true,
  });
  expect(resultData(provisioned)).toMatchObject({ provisioned: true, role: "student" });
  const completed = await call(user, "completeOnboarding", {
    profile: {
      learningProgram: "school",
      boardId: BOARD_ID,
      grade,
      streamId: null,
      interfaceLanguage: "en",
      contentLanguages: ["en"],
      learningPreferences: [],
    },
  });
  expect(completed.status).toBe(200);
}

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      appId: "1:000000000000:web:gyanichacha-demo",
    },
    `learning-integration-${stamp}`,
  );
  auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });
  if (getAdminApps().length === 0) initializeAdminApp({ projectId: PROJECT_ID });

  superAdmin = await registerAndVerify(`learn.super.${suffix}@example.com`);
  editorUser = await registerAndVerify(`learn.editor.${suffix}@example.com`);
  reviewerUser = await registerAndVerify(`learn.reviewer.${suffix}@example.com`);
  studentA = await registerAndVerify(`learn.student.${suffix}@example.com`);
  studentB = await registerAndVerify(`learn.studentb.${suffix}@example.com`);
  suspendedUser = await registerAndVerify(`learn.suspended.${suffix}@example.com`);

  await seedUserDoc(superAdmin.uid, "super-admin", "super-admin");
  await seedUserDoc(editorUser.uid, "editor", "staff");
  await seedUserDoc(reviewerUser.uid, "reviewer", "staff");

  const db = getFirestore(getAdminApps()[0]!);
  const now = Timestamp.now();
  await db.doc(`boards/${BOARD_ID}`).set({
    code: BOARD_ID,
    nameEn: "Learning Test Board",
    nameHi: "Learning Test Board",
    shortName: "LTB",
    status: "published",
    visibility: "public",
    createdAt: now,
    updatedAt: now,
  });
  await db.doc(`subjects/${SUBJECT_ID}`).set({
    code: SUBJECT_ID,
    slug: SUBJECT_ID,
    nameEn: "Number Sense",
    nameHi: "Number Sense",
    status: "published",
    visibility: "public",
    createdAt: now,
    updatedAt: now,
  });
  await db.doc(`gradeConfigs/${BOARD_ID}_g7`).set({
    boardId: BOARD_ID,
    grade: 7,
    streamIds: [],
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  await db.doc(`gradeConfigs/${BOARD_ID}_g8`).set({
    boardId: BOARD_ID,
    grade: 8,
    streamIds: [],
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  await db.doc(`curricula/${CURRICULUM_ID}`).set({
    boardId: BOARD_ID,
    grade: 7,
    streamId: null,
    subjectIds: [SUBJECT_ID],
    academicYear: "2026-2027",
    version: "1",
    title: { en: "Number Sense Grade 7" },
    status: "published",
    visibility: "public",
    createdAt: now,
    updatedAt: now,
  });
  await db.doc(`chapters/${CHAPTER_ID}`).set({
    code: "intro",
    curriculumId: CURRICULUM_ID,
    boardId: BOARD_ID,
    grade: 7,
    subjectId: SUBJECT_ID,
    titleEn: "Getting Started",
    titleHi: "Getting Started",
    chapterNumber: 1,
    order: 1,
    status: "draft",
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });
  await db.doc(`topics/${TOPIC_ID}`).set({
    code: "basics",
    chapterId: CHAPTER_ID,
    curriculumId: CURRICULUM_ID,
    boardId: BOARD_ID,
    grade: 7,
    subjectId: SUBJECT_ID,
    titleEn: "Counting Basics",
    titleHi: "Counting Basics",
    order: 1,
    status: "draft",
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });

  await provisionAndOnboard(studentA, 7);
  await provisionAndOnboard(studentB, 8);
  await seedUserDoc(suspendedUser.uid, "student", "adult-learner", "suspended");
  await db.doc(`studentProfiles/${suspendedUser.uid}`).set({
    uid: suspendedUser.uid,
    accountKind: "adult-learner",
    status: "active",
    displayName: "Suspended Learner",
    boardId: BOARD_ID,
    grade: 7,
    streamId: null,
    interfaceLanguage: "en",
    contentLanguage: "en",
    preferredContentLanguages: ["en"],
    learningPreferences: [],
    learningProgram: "school",
    onboarding: { status: "complete", schemaVersion: 1 },
    createdAt: now,
    updatedAt: now,
  });
});

afterAll(async () => {
  // Clean seeded catalogue/structure docs so sibling files sharing this
  // suite still see an empty catalogue (legacy onboarding fallback).
  try {
    const gdb = getFirestore(getAdminApps()[0]!);
    const fixed = [
      `boards/${BOARD_ID}`,
      `gradeConfigs/${BOARD_ID}_g7`,
      `gradeConfigs/${BOARD_ID}_g8`,
      `subjects/${SUBJECT_ID}`,
      `curricula/${CURRICULUM_ID}`,
      `chapters/${CHAPTER_ID}`,
      `topics/${TOPIC_ID}`,
    ];
    for (const path of fixed) {
      await gdb.doc(path).delete().catch(() => undefined);
    }
    for (const collection of ["publishedContent", "contentRevisions"]) {
      const snap = await gdb
        .collection(collection)
        .where("curriculumId", "==", CURRICULUM_ID)
        .limit(100)
        .get()
        .catch(() => null);
      if (snap) {
        for (const docSnap of snap.docs) {
          await docSnap.ref.delete().catch(() => undefined);
        }
      }
    }
  } catch {
    // Cleanup is best-effort; failures surface only via sibling files.
  }
  await signOut(auth).catch(() => undefined);
  await deleteApp(app).catch(() => undefined);
});

describe("student learning delivery", () => {
  test("editor authors, reviewer approves, super-admin publishes a lesson; student A receives it", async () => {
    const created = await call(editorUser, "createContentRevision", {
      type: "lesson",
      curriculumId: CURRICULUM_ID,
      chapterId: CHAPTER_ID,
      topicId: TOPIC_ID,
      titleEn: "Counting Basics Lesson",
      language: "en",
      ownershipDeclaration: "Original lesson written by me for this test fixture.",
      blocks: [
        { type: "heading", level: 2, text: "Counting" },
        { type: "paragraph", text: "Numbers help us count objects around us." },
        { type: "list", items: ["one", "two", "three"] },
      ],
    });
    expect(created.status).toBe(200);
    lessonRevisionId = String(resultData(created).revisionId);
    lessonContentId = String(resultData(created).contentId);

    // Draft is invisible to the student (no published projection yet).
    const draftView = await call(studentA, "getLearningResource", { contentId: lessonContentId });
    expect(errorStatus(draftView)).toMatch(/NOT_FOUND/);

    const submitted = await call(editorUser, "submitContentForReview", { revisionId: lessonRevisionId });
    expect(submitted.status).toBe(200);
    const started = await call(reviewerUser, "startReview", { revisionId: lessonRevisionId });
    expect(started.status).toBe(200);
    const approved = await call(reviewerUser, "approveRevision", { revisionId: lessonRevisionId });
    expect(approved.status).toBe(200);
    const published = await call(superAdmin, "publishRevision", { revisionId: lessonRevisionId });
    expect(published.status).toBe(200);

    const subjects = await call(studentA, "getMyLearningSubjects", {});
    expect(subjects.status).toBe(200);
    const subjectList = resultData(subjects).subjects as Record<string, unknown>[];
    const mine = subjectList.find((s) => s.subjectId === SUBJECT_ID);
    expect(mine).toMatchObject({
      nameEn: "Number Sense",
      chapterCount: 1,
      publishedResourceCount: 1,
      requiredResourceCount: 1,
      hasPublishedContent: true,
    });

    const chapters = await call(studentA, "getSubjectChapters", {
      curriculumId: CURRICULUM_ID,
      subjectId: SUBJECT_ID,
    });
    expect(chapters.status).toBe(200);
    const chapterList = resultData(chapters).chapters as Record<string, unknown>[];
    expect(chapterList[0]).toMatchObject({ chapterId: CHAPTER_ID, topicCount: 1 });

    const topics = await call(studentA, "getChapterTopics", { chapterId: CHAPTER_ID });
    expect(topics.status).toBe(200);
    const topicList = resultData(topics).topics as Record<string, unknown>[];
    expect(topicList[0]).toMatchObject({ topicId: TOPIC_ID, publishedResourceCount: 1 });

    const resources = await call(studentA, "getTopicResources", { topicId: TOPIC_ID });
    expect(resources.status).toBe(200);
    const resourceList = resultData(resources).resources as Record<string, unknown>[];
    expect(resourceList).toHaveLength(1);
    expect(resourceList[0]).toMatchObject({ contentId: lessonContentId, type: "lesson", required: true });
    // No reviewer/contributor leakage in student summaries.
    expect(resourceList[0]).not.toHaveProperty("contributorUid");
    expect(resourceList[0]).not.toHaveProperty("reviewComment");

    const detail = await call(studentA, "getLearningResource", { contentId: lessonContentId });
    expect(detail.status).toBe(200);
    const detailData = resultData(detail);
    expect(detailData).toMatchObject({ type: "lesson", titleEn: "Counting Basics Lesson" });
    const blocks = detailData.blocks as Record<string, unknown>[];
    expect(blocks[0]).toMatchObject({ type: "heading", text: "Counting" });
    expect(blocks[2]).toMatchObject({ type: "list" });
    expect(detailData).not.toHaveProperty("ownershipDeclaration");
    expect(detailData).not.toHaveProperty("contributorUid");
  }, 300_000);

  test("student B (different grade) and cross-learner access are denied; suspended denied", async () => {
    const subjectsB = await call(studentB, "getMyLearningSubjects", {});
    expect(subjectsB.status).toBe(200);
    const listB = resultData(subjectsB).subjects as Record<string, unknown>[];
    expect(listB.some((s) => s.subjectId === SUBJECT_ID && s.curriculumId === CURRICULUM_ID)).toBe(false);

    const detailB = await call(studentB, "getLearningResource", { contentId: lessonContentId });
    expect(errorStatus(detailB)).toMatch(/PERMISSION_DENIED|NOT_FOUND/);

    const forged = await call(studentA, "getMyLearningSubjects", { learnerId: studentB.uid });
    expect(errorStatus(forged)).toMatch(/PERMISSION_DENIED/);

    const suspended = await call(suspendedUser, "getMyLearningSubjects", {});
    expect(errorStatus(suspended)).toMatch(/PERMISSION_DENIED/);

    const unauthenticated = await call(null, "getMyLearningSubjects", {});
    expect(unauthenticated.status).toBe(401);
  }, 300_000);

  test("bookmarks are idempotent, progress aggregates, continue-learning persists", async () => {
    const first = await call(studentA, "createBookmark", { contentId: lessonContentId });
    expect(first.status).toBe(200);
    expect(resultData(first)).toMatchObject({ bookmarked: true, created: true });
    const again = await call(studentA, "createBookmark", { contentId: lessonContentId });
    expect(resultData(again)).toMatchObject({ bookmarked: true, created: false });

    const list = await call(studentA, "listMyBookmarks", {});
    const bookmarks = resultData(list).bookmarks as Record<string, unknown>[];
    expect(bookmarks).toHaveLength(1);
    expect(bookmarks[0]).toMatchObject({ contentId: lessonContentId, available: true });

    const opened = await call(studentA, "updateLearningProgress", {
      contentId: lessonContentId,
      action: "opened",
    });
    expect(opened.status).toBe(200);
    expect(resultData(opened)).toMatchObject({ state: "in_progress" });

    const topicMid = await call(studentA, "getChapterTopics", { chapterId: CHAPTER_ID });
    const midTopics = resultData(topicMid).topics as Record<string, unknown>[];
    expect(midTopics[0]).toMatchObject({ state: "in_progress", completedRequired: 0, totalRequired: 1 });

    const completed = await call(studentA, "updateLearningProgress", {
      contentId: lessonContentId,
      action: "completed",
    });
    expect(resultData(completed)).toMatchObject({ state: "completed" });

    const topicDone = await call(studentA, "getChapterTopics", { chapterId: CHAPTER_ID });
    const doneTopics = resultData(topicDone).topics as Record<string, unknown>[];
    expect(doneTopics[0]).toMatchObject({ state: "completed", completedRequired: 1 });

    const cont = await call(studentA, "getContinueLearning", {});
    expect(cont.status).toBe(200);
    // The only required resource is completed, so nothing remains to continue.
    expect(resultData(cont).continueLearning).toBeNull();

    const dashboard = await call(studentA, "getLearningDashboard", {});
    expect(dashboard.status).toBe(200);
    expect(resultData(dashboard)).toMatchObject({ completedResourceCount: 1, bookmarkCount: 1 });
  }, 300_000);

  test("question content is never served to students (no answer keys)", async () => {
    const db = getFirestore(getAdminApps()[0]!);
    const now = Timestamp.now();
    const qContentId = `learn-q-${suffix}`;
    const qRevisionId = `${qContentId}-r1`;
    await db.doc(`contentRevisions/${qRevisionId}`).set({
      contentId: qContentId,
      revisionId: qRevisionId,
      revisionNumber: 1,
      type: "question",
      curriculumId: CURRICULUM_ID,
      chapterId: CHAPTER_ID,
      topicId: TOPIC_ID,
      boardId: BOARD_ID,
      grade: 7,
      subjectId: SUBJECT_ID,
      titleEn: "Secret question",
      language: "en",
      status: "published",
      contributorUid: editorUser.uid,
      createdAt: now,
      updatedAt: now,
    });
    await db.doc(`publishedContent/${qContentId}`).set({
      contentId: qContentId,
      revisionId: qRevisionId,
      type: "question",
      curriculumId: CURRICULUM_ID,
      chapterId: CHAPTER_ID,
      topicId: TOPIC_ID,
      boardId: BOARD_ID,
      grade: 7,
      subjectId: SUBJECT_ID,
      titleEn: "Secret question",
      language: "en",
      contributorUid: editorUser.uid,
      publishedAt: now,
      updatedAt: now,
    });
    const detail = await call(studentA, "getLearningResource", { contentId: qContentId });
    expect(errorStatus(detail)).toMatch(/NOT_FOUND/);
    const resources = await call(studentA, "getTopicResources", { topicId: TOPIC_ID });
    const list = resultData(resources).resources as Record<string, unknown>[];
    expect(list.some((r) => r.contentId === qContentId)).toBe(false);
  }, 300_000);

  test("draft revision of same content does not leak; republish serves v2; unpublish denies", async () => {
    // v2 draft (superseding) — student still sees v1.
    const v2 = await call(editorUser, "createContentRevision", {
      type: "lesson",
      curriculumId: CURRICULUM_ID,
      chapterId: CHAPTER_ID,
      topicId: TOPIC_ID,
      titleEn: "Counting Basics Lesson v2",
      language: "en",
      ownershipDeclaration: "Original lesson written by me for this test fixture.",
      supersedesRevisionId: lessonRevisionId,
      blocks: [{ type: "paragraph", text: "Version two text." }],
    });
    expect(v2.status).toBe(200);
    const v2Id = String(resultData(v2).revisionId);
    const stillV1 = await call(studentA, "getLearningResource", { contentId: lessonContentId });
    const v1Blocks = resultData(stillV1).blocks as Record<string, unknown>[];
    expect(v1Blocks[0]).toMatchObject({ text: "Counting" });

    const policyChange = {
      kind: "resource", id: v2Id, version: 0,
      policy: { premium: true, coins: null, badgeId: null },
    };
    expect((await call(editorUser, "configureMembership", policyChange)).status).toBe(403);
    expect((await call(superAdmin, "configureMembership", policyChange)).status).toBe(200);
    const fetchLesson = () => call(studentA, "getLearningResource", { contentId: lessonContentId });
    expect((await fetchLesson()).status).toBe(403);
    await call(editorUser, "submitContentForReview", { revisionId: v2Id });
    await call(reviewerUser, "startReview", { revisionId: v2Id });
    await call(reviewerUser, "approveRevision", { revisionId: v2Id });
    const published2 = await call(superAdmin, "publishRevision", { revisionId: v2Id });
    expect(published2.status).toBe(200);
    expect((await fetchLesson()).status).toBe(403);
    expect((await call(superAdmin, "configureMembership", {
      ...policyChange, version: 1, policy: { ...policyChange.policy, premium: false },
    })).status).toBe(200);

    const nowV2 = await call(studentA, "getLearningResource", { contentId: lessonContentId });
    expect(nowV2.status).toBe(200);
    const v2Blocks = resultData(nowV2).blocks as Record<string, unknown>[];
    expect(v2Blocks[0]).toMatchObject({ text: "Version two text." });
    // Progress completed against v1 no longer counts against v2.
    expect(resultData(nowV2).progress).toMatchObject({ state: "in_progress" });

    const unpublished = await call(superAdmin, "unpublishContent", {
      revisionId: v2Id,
      reason: "Test unpublish for Phase 6 denial check.",
    });
    expect(unpublished.status).toBe(200);
    const deniedNow = await call(studentA, "getLearningResource", { contentId: lessonContentId });
    expect(errorStatus(deniedNow)).toMatch(/NOT_FOUND/);

    const bookmarks = await call(studentA, "listMyBookmarks", {});
    const list = resultData(bookmarks).bookmarks as Record<string, unknown>[];
    expect(list[0]).toMatchObject({ contentId: lessonContentId, available: false });

    const removed = await call(studentA, "removeBookmark", { contentId: lessonContentId });
    expect(resultData(removed)).toMatchObject({ bookmarked: false, removed: true });
    await signInWithEmailAndPassword(auth, studentA.email!, password).catch(() => undefined);
  }, 300_000);
});
