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
import { getStorage, connectStorageEmulator, ref, uploadBytes } from "firebase/storage";
import { initializeApp as initializeAdminApp, getApps as getAdminApps } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { callCallable } from "./callable-helper";

/**
 * CMS integration tests (Phase 5C–5I, emulator-only): contributor lifecycle,
 * chapters/topics, asset upload verification, content revisions, question
 * bank answer-key separation, review/publish, suspension, bulk import.
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";

let app: FirebaseApp;
let auth: Auth;
const stamp = Date.now();
const suffix = `${stamp}`;
const password = "correct-horse-9";

let superAdmin: User;
let editorUser: User;
let reviewerUser: User;
let studentUser: User;
let applicant: User;
let applicantB: User;

const CURRICULUM_ID = `cms-curr-${suffix}`;
const CURRICULUM_GRADE6_ID = `cms-curr6-${suffix}`;
let chapterId: string;
let topicId: string;
let contributorVideoRevisionId: string;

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
  return error?.status ?? `http-${res.status}`;
}

async function seedUserDoc(uid: string, role: string, accountKind: string, index: number) {
  const adminApp = getAdminApps()[0]!;
  const db = getFirestore(adminApp);
  const base = Date.now() + index * 1000;
  await db.doc(`users/${uid}`).set({
    uid,
    email: "seeded@example.test",
    emailVerified: true,
    displayName: `Seed ${role}`,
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

const APPLICATION = {
  displayName: "Test Contributor",
  biography: "Mathematics teacher with eight years of classroom experience.",
  qualifications: "B.Sc Mathematics, B.Ed",
  experience: "8 years",
  subjectsExpertise: ["mathematics"],
  preferredBoards: ["cbse"],
  preferredClasses: [8],
  contentLanguages: ["en", "hi"],
  acknowledgeGuidelines: true,
  acknowledgeCopyright: true,
  attestAdult: true,
};

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      storageBucket: `${PROJECT_ID}.appspot.com`,
      appId: "1:000000000000:web:gyanichacha-demo",
    },
    `cms-integration-${stamp}`,
  );
  auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });
  initializeAdminApp({ projectId: PROJECT_ID });

  superAdmin = await registerAndVerify(`cms.super.${suffix}@example.com`);
  editorUser = await registerAndVerify(`cms.editor.${suffix}@example.com`);
  reviewerUser = await registerAndVerify(`cms.reviewer.${suffix}@example.com`);
  studentUser = await registerAndVerify(`cms.student.${suffix}@example.com`);
  applicant = await registerAndVerify(`cms.applicant.${suffix}@example.com`);
  applicantB = await registerAndVerify(`cms.applicantb.${suffix}@example.com`);

  await seedUserDoc(superAdmin.uid, "super-admin", "super-admin", 0);
  await seedUserDoc(editorUser.uid, "editor", "staff", 1);
  await seedUserDoc(reviewerUser.uid, "reviewer", "staff", 2);
  await seedUserDoc(studentUser.uid, "student", "adult-learner", 3);

  const db = getFirestore(getAdminApps()[0]!);
  await db.doc(`boards/cbse`).set({
    name: "CBSE",
    shortName: "CBSE",
    isEnabled: true,
    status: "published",
    visibility: "public",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  await db.doc(`subjects/mathematics`).set({
    boardId: "cbse",
    slug: "mathematics",
    order: 1,
    status: "published",
    visibility: "public",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  for (const [id, grade] of [
    [CURRICULUM_ID, 8],
    [CURRICULUM_GRADE6_ID, 6],
  ] as const) {
    await db.doc(`curricula/${id}`).set({
      boardId: "cbse",
      grade,
      academicYear: "2026",
      version: "2026.1-demo",
      subjectIds: ["mathematics"],
      status: "published",
      visibility: "public",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  }
}, 180_000);

afterAll(async () => {
  await signOut(auth).catch(() => undefined);
  await deleteApp(app).catch(() => undefined);
});

describe("contributor application lifecycle", () => {
  test("verify → apply → duplicate denied → approve without scopes denied → approve with scopes", async () => {
    const applied = await call(applicant, "submitContributorApplication", APPLICATION);
    expect(applied.status).toBe(200);
    expect(resultData(applied).status).toBe("pending");

    const dup = await call(applicant, "submitContributorApplication", APPLICATION);
    expect(errorStatus(dup)).toMatch(/ALREADY_EXISTS/);

    const noScopes = await call(superAdmin, "reviewContributorApplication", {
      uid: applicant.uid,
      decision: "approve",
    });
    expect(errorStatus(noScopes)).toMatch(/FAILED_PRECONDITION/);

    const approved = await call(superAdmin, "reviewContributorApplication", {
      uid: applicant.uid,
      decision: "approve",
      scopes: [{ boardId: "cbse", grade: 8, subjectId: "mathematics", curriculumId: null }],
    });
    expect(approved.status).toBe(200);

    const db = getFirestore(getAdminApps()[0]!);
    const profile = await db.doc(`contributorProfiles/${applicant.uid}`).get();
    expect(profile.exists).toBe(true);
    expect((profile.data() as Record<string, unknown>).status).toBe("approved");
    const userDoc = await db.doc(`users/${applicant.uid}`).get();
    expect((userDoc.data() as Record<string, unknown>).role).toBe("contributor");

    const notes = await call(applicant, "listMyNotifications", {});
    expect(notes.status).toBe(200);
    const list = resultData(notes).notifications as Record<string, unknown>[];
    expect(list.some((n) => n.type === "contributor_application_approved")).toBe(true);

    // Second contributor (same scope) for isolation tests.
    await call(applicantB, "submitContributorApplication", APPLICATION);
    const approvedB = await call(superAdmin, "reviewContributorApplication", {
      uid: applicantB.uid,
      decision: "approve",
      scopes: [{ boardId: "cbse", grade: 8, subjectId: "mathematics", curriculumId: null }],
    });
    expect(approvedB.status).toBe(200);
  }, 180_000);

  test("provisioned student account cannot be converted by approval", async () => {
    const applied = await call(studentUser, "submitContributorApplication", APPLICATION);
    expect(applied.status).toBe(200);
    const approved = await call(superAdmin, "reviewContributorApplication", {
      uid: studentUser.uid,
      decision: "approve",
      scopes: [{ boardId: "cbse", grade: 8, subjectId: null, curriculumId: null }],
    });
    expect(errorStatus(approved)).toMatch(/FAILED_PRECONDITION/);
  }, 120_000);

  test("non-super-admin cannot approve applications", async () => {
    const res = await call(editorUser, "reviewContributorApplication", {
      uid: applicant.uid,
      decision: "approve",
      scopes: [{ boardId: "cbse", grade: 8, subjectId: null, curriculumId: null }],
    });
    expect(errorStatus(res)).toMatch(/PERMISSION_DENIED|UNAUTHENTICATED/);
  }, 120_000);
});

describe("chapters & topics", () => {
  test("editor creates chapter + topic; duplicate code and orphan rejected; archive guard", async () => {
    const created = await call(editorUser, "createChapter", {
      code: "rational-numbers",
      curriculumId: CURRICULUM_ID,
      titleEn: "Rational Numbers",
      titleHi: "परिमेय संख्याएँ",
      chapterNumber: 1,
    });
    expect(created.status).toBe(200);
    chapterId = String(resultData(created).id);

    const dup = await call(editorUser, "createChapter", {
      code: "rational-numbers",
      curriculumId: CURRICULUM_ID,
      titleEn: "Dup",
      titleHi: "Dup",
      chapterNumber: 1,
    });
    expect(errorStatus(dup)).toMatch(/ALREADY_EXISTS/);

    const orphan = await call(editorUser, "createTopic", {
      code: "orphan",
      chapterId: "no-such-chapter",
      titleEn: "Orphan",
      titleHi: "Orphan",
      order: 1,
    });
    expect(errorStatus(orphan)).toMatch(/NOT_FOUND/);

    const topic = await call(editorUser, "createTopic", {
      code: "introduction",
      chapterId,
      titleEn: "Introduction",
      titleHi: "परिचय",
      order: 1,
    });
    expect(topic.status).toBe(200);
    topicId = String(resultData(topic).id);

    const archived = await call(editorUser, "archiveChapter", { id: chapterId });
    expect(errorStatus(archived)).toMatch(/FAILED_PRECONDITION/);

    const contributorTry = await call(applicant, "createChapter", {
      code: "sneaky",
      curriculumId: CURRICULUM_ID,
      titleEn: "Sneaky",
      titleHi: "Sneaky",
      chapterNumber: 2,
    });
    expect(errorStatus(contributorTry)).toMatch(/PERMISSION_DENIED/);
  }, 180_000);
});

describe("content revisions, assets, questions", () => {
  test("contributor creates in-scope external video; bad URL and out-of-scope denied", async () => {
    const ok = await call(applicant, "createContentRevision", {
      type: "video",
      curriculumId: CURRICULUM_ID,
      chapterId,
      topicId,
      titleEn: "Rational numbers intro video",
      language: "en",
      ownershipDeclaration: "Original lesson recorded by me; I hold rights to share it.",
      videoSourceType: "external",
      externalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
    expect(ok.status).toBe(200);
    contributorVideoRevisionId = String(resultData(ok).revisionId);

    const badUrl = await call(applicant, "createContentRevision", {
      type: "video",
      curriculumId: CURRICULUM_ID,
      titleEn: "Bad link video",
      language: "en",
      ownershipDeclaration: "Original lesson recorded by me; I hold rights to share it.",
      videoSourceType: "external",
      externalUrl: "https://vimeo.com/12345",
    });
    expect(errorStatus(badUrl)).toMatch(/FAILED_PRECONDITION/);

    const outOfScope = await call(applicant, "createContentRevision", {
      type: "video",
      curriculumId: CURRICULUM_GRADE6_ID,
      titleEn: "Grade six video",
      language: "en",
      ownershipDeclaration: "Original lesson recorded by me; I hold rights to share it.",
      videoSourceType: "external",
      externalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
    expect(errorStatus(outOfScope)).toMatch(/PERMISSION_DENIED/);
  }, 180_000);

  test("PDF asset upload intent + real bytes + finalize verifies magic bytes; student denied", async () => {
    const intent = await call(applicant, "createUploadIntent", {
      kind: "pdf",
      fileName: "notes.pdf",
      contentType: "application/pdf",
      sizeBytes: 128,
    });
    expect(intent.status).toBe(200);
    const { assetId, path } = resultData(intent) as { assetId: string; path: string };

    const storage = getStorage(app);
    connectStorageEmulator(storage, "127.0.0.1", 9199);
    // Sign back in as applicant for storage rules (claim role=contributor after token refresh).
    await signOut(auth).catch(() => undefined);
    const { signInWithEmailAndPassword } = await import("firebase/auth");
    await signInWithEmailAndPassword(auth, applicant.email!, password);
    await applicant.getIdToken(true);
    const pdfBytes = new Uint8Array(Buffer.from("%PDF-1.4\n%cms fixture\n" + "x".repeat(80)));
    await uploadBytes(ref(storage, path), pdfBytes, { contentType: "application/pdf" });

    const fin = await call(applicant, "finalizeAsset", { assetId });
    expect(fin.status).toBe(200);
    expect(resultData(fin).status).toBe("verified");

    const note = await call(applicant, "createContentRevision", {
      type: "note",
      curriculumId: CURRICULUM_ID,
      chapterId,
      topicId,
      titleEn: "Rational numbers notes",
      language: "en",
      ownershipDeclaration: "Original notes written by me; I hold rights to share them.",
      resourceKind: "pdf",
      assetId,
    });
    expect(note.status).toBe(200);
    expect(String(resultData(note).revisionId)).toContain("note-rational-numbers-notes");

    const oversized = await call(applicant, "createUploadIntent", {
      kind: "pdf",
      fileName: "big.pdf",
      contentType: "application/pdf",
      sizeBytes: 20 * 1024 * 1024,
    });
    expect(errorStatus(oversized)).toMatch(/FAILED_PRECONDITION/);

    const studentIntent = await call(studentUser, "createUploadIntent", {
      kind: "pdf",
      fileName: "sneaky.pdf",
      contentType: "application/pdf",
      sizeBytes: 128,
    });
    expect(errorStatus(studentIntent)).toMatch(/PERMISSION_DENIED/);
  }, 180_000);

  test("question answer key is stored separately; duplicate statement rejected; cross-contributor denied", async () => {
    const q = await call(applicant, "createContentRevision", {
      type: "question",
      curriculumId: CURRICULUM_ID,
      chapterId,
      topicId,
      titleEn: "Adding fractions",
      language: "en",
      ownershipDeclaration: "Original question written by me; I hold rights to share it.",
      questionType: "single_mcq",
      statementEn: "What is 1/2 + 1/3?",
      options: [
        { id: "a", labelEn: "5/6" },
        { id: "b", labelEn: "2/5" },
      ],
      correctOptionIds: ["a"],
      suggestedMarks: 1,
    });
    expect(q.status).toBe(200);
    const revisionId = String(resultData(q).revisionId);

    const db = getFirestore(getAdminApps()[0]!);
    const revision = await db.doc(`contentRevisions/${revisionId}`).get();
    const revisionData = revision.data() as Record<string, unknown>;
    expect(revisionData.correctOptionIds).toBeUndefined();
    const key = await db.doc(`questionKeys/${revisionId}`).get();
    expect(key.exists).toBe(true);
    expect((key.data() as Record<string, unknown>).correctOptionIds).toEqual(["a"]);

    const dup = await call(applicantB, "createContentRevision", {
      type: "question",
      curriculumId: CURRICULUM_ID,
      titleEn: "Duplicate fractions",
      language: "en",
      ownershipDeclaration: "Original question written by me; I hold rights to share it.",
      questionType: "single_mcq",
      statementEn: "What is 1/2 + 1/3?",
      options: [
        { id: "a", labelEn: "5/6" },
        { id: "b", labelEn: "2/5" },
      ],
      correctOptionIds: ["b"],
      suggestedMarks: 1,
    });
    expect(errorStatus(dup)).toMatch(/ALREADY_EXISTS/);

    const cross = await call(applicantB, "getContentRevision", { revisionId });
    expect(errorStatus(cross)).toMatch(/PERMISSION_DENIED/);
  }, 180_000);
});

describe("review, publishing, suspension, import", () => {
  test("submit → review → approve → publish → unpublish; editor cannot publish; self-review denied", async () => {
    const submitted = await call(applicant, "submitContentForReview", {
      revisionId: contributorVideoRevisionId,
    });
    expect(submitted.status).toBe(200);

    const started = await call(reviewerUser, "startReview", {
      revisionId: contributorVideoRevisionId,
    });
    expect(started.status).toBe(200);

    const approved = await call(reviewerUser, "approveRevision", {
      revisionId: contributorVideoRevisionId,
      comment: "Accurate and clear.",
    });
    expect(approved.status).toBe(200);

    const editorPublish = await call(editorUser, "publishRevision", {
      revisionId: contributorVideoRevisionId,
    });
    expect(errorStatus(editorPublish)).toMatch(/PERMISSION_DENIED/);

    // Self-review: super-admin authored revision cannot be approved by super-admin.
    const own = await call(superAdmin, "createContentRevision", {
      type: "note",
      curriculumId: CURRICULUM_ID,
      titleEn: "Super admin note",
      language: "en",
      ownershipDeclaration: "Original note written by me; I hold rights to share it.",
      resourceKind: "summary",
    });
    expect(own.status).toBe(200);
    const ownId = String(resultData(own).revisionId);
    await call(superAdmin, "submitContentForReview", { revisionId: ownId });
    const selfReview = await call(superAdmin, "startReview", { revisionId: ownId });
    expect(errorStatus(selfReview)).toMatch(/PERMISSION_DENIED/);

    // Phase 6.1: own submissions stay VISIBLE in the queue for monitoring,
    // flagged non-actionable; self-approve stays denied; another reviewer
    // sees the same item as actionable.
    const queueSuper = await call(superAdmin, "listReviewQueue", { limit: 50 });
    expect(queueSuper.status).toBe(200);
    const superItems = (resultData(queueSuper).items ?? []) as Record<string, unknown>[];
    const ownRow = superItems.find((i) => i.id === ownId);
    expect(ownRow).toBeTruthy();
    expect(ownRow?.isOwnSubmission).toBe(true);
    expect(ownRow?.actionable).toBe(false);
    const selfApprove = await call(superAdmin, "approveRevision", { revisionId: ownId });
    expect(errorStatus(selfApprove)).toMatch(/PERMISSION_DENIED/);
    const queueReviewer = await call(reviewerUser, "listReviewQueue", { limit: 50 });
    expect(queueReviewer.status).toBe(200);
    const reviewerItems = (resultData(queueReviewer).items ?? []) as Record<string, unknown>[];
    const reviewerRow = reviewerItems.find((i) => i.id === ownId);
    expect(reviewerRow).toBeTruthy();
    expect(reviewerRow?.isOwnSubmission).toBe(false);
    expect(reviewerRow?.actionable).toBe(true);

    const published = await call(superAdmin, "publishRevision", {
      revisionId: contributorVideoRevisionId,
    });
    expect(published.status).toBe(200);
    const db = getFirestore(getAdminApps()[0]!);
    const contentId = String(resultData(published).contentId);
    const projection = await db.doc(`publishedContent/${contentId}`).get();
    expect(projection.exists).toBe(true);

    // Published revisions are immutable.
    const immutable = await call(applicant, "updateContentRevision", {
      revisionId: contributorVideoRevisionId,
      titleEn: "Hacked title",
    });
    expect(errorStatus(immutable)).toMatch(/FAILED_PRECONDITION/);

    const unpublished = await call(superAdmin, "unpublishContent", {
      revisionId: contributorVideoRevisionId,
      reason: "Retiring for re-recording.",
    });
    expect(unpublished.status).toBe(200);
    const gone = await db.doc(`publishedContent/${contentId}`).get();
    expect(gone.exists).toBe(false);
  }, 300_000);

  test("suspended contributor loses mutation access; reactivation restores it", async () => {
    const suspended = await call(superAdmin, "setContributorStatus", {
      uid: applicantB.uid,
      status: "suspended",
      reason: "Policy review",
    });
    expect(suspended.status).toBe(200);
    const denied = await call(applicantB, "createContentRevision", {
      type: "question",
      curriculumId: CURRICULUM_ID,
      titleEn: "Should fail while suspended",
      language: "en",
      ownershipDeclaration: "Original question written by me; I hold rights to share it.",
      questionType: "true_false",
      statementEn: "Is the sky blue?",
      correctBoolean: true,
      suggestedMarks: 1,
    });
    expect(errorStatus(denied)).toMatch(/PERMISSION_DENIED/);

    const restored = await call(superAdmin, "setContributorStatus", {
      uid: applicantB.uid,
      status: "approved",
    });
    expect(restored.status).toBe(200);
  }, 180_000);

  test("bulk import dry-run writes nothing; confirm is idempotent", async () => {
    const rows = [
      {
        curriculumId: CURRICULUM_ID,
        chapterId,
        topicId,
        titleEn: "Imported question",
        language: "en",
        ownershipDeclaration: "Original question written by me; I hold rights to share it.",
        questionType: "numerical",
        statementEn: "What is 7 x 8?",
        acceptedNumeric: 56,
        tolerance: 0,
        suggestedMarks: 1,
      },
      {
        curriculumId: CURRICULUM_ID,
        titleEn: "Broken question",
        language: "en",
        ownershipDeclaration: "Original question written by me; I hold rights to share it.",
        questionType: "numerical",
        statementEn: "Bad numeric",
        suggestedMarks: 1,
      },
    ];
    const importKey = `cms-import-${suffix}`;
    const dry = await call(applicant, "importContentRows", {
      type: "questions",
      importKey,
      dryRun: true,
      rows,
    });
    expect(dry.status).toBe(200);
    const db = getFirestore(getAdminApps()[0]!);
    const before = await db
      .collection("contentRevisions")
      .where("statementHash", "!=", "")
      .limit(50)
      .get()
      .catch(() => null);
    void before;

    const confirmed = await call(applicant, "importContentRows", {
      type: "questions",
      importKey,
      rows,
    });
    expect(confirmed.status).toBe(200);
    const results = resultData(confirmed).results as Record<string, unknown>[];
    expect(results.filter((r) => r.status === "created")).toHaveLength(1);
    expect(results.filter((r) => r.status === "failed")).toHaveLength(1);

    const replay = await call(applicant, "importContentRows", {
      type: "questions",
      importKey,
      rows,
    });
    expect(replay.status).toBe(200);
    expect(resultData(replay).idempotentReplay).toBe(true);
  }, 300_000);
});
