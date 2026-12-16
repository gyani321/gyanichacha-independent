// Seeds a deterministic published-learning fixture into the PERISISTENT
// emulator (never cloud): board/class/subject/chapter/topic + a published
// lesson, external video and supplementary note. Idempotent upserts.
// Usage: node scripts/seed-learning-fixture.mjs
process.env.GCLOUD_PROJECT = "demo-gyanichacha";
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: "demo-gyanichacha" });
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

const admin = await import("firebase-admin/app");
const firestore = await import("firebase-admin/firestore");

const app =
  admin.getApps()[0] ?? admin.initializeApp({ projectId: "demo-gyanichacha" });
const db = firestore.getFirestore(app);
const now = firestore.FieldValue.serverTimestamp();

const BOARD = "learn-drive-board";
const SUBJECT = "learn-drive-subject";
const CURRICULUM = "learn-drive-curr";
const CHAPTER = `${CURRICULUM}--intro`;
const TOPIC = `${CHAPTER}--basics`;

const docs = [
  [
    `boards/${BOARD}`,
    {
      code: BOARD,
      nameEn: "Learning Drive Board",
      nameHi: "Learning Drive Board",
      shortName: "LDB",
      status: "published",
      visibility: "public",
    },
  ],
  [
    `gradeConfigs/${BOARD}_g7`,
    { boardId: BOARD, grade: 7, streamIds: [], status: "active" },
  ],
  [
    `subjects/${SUBJECT}`,
    {
      code: SUBJECT,
      slug: SUBJECT,
      nameEn: "Counting Drive",
      nameHi: "Counting Drive",
      status: "published",
      visibility: "public",
    },
  ],
  [
    `curricula/${CURRICULUM}`,
    {
      boardId: BOARD,
      grade: 7,
      streamId: null,
      subjectIds: [SUBJECT],
      academicYear: "2026-2027",
      version: "1",
      title: { en: "Counting Drive Grade 7" },
      status: "published",
      visibility: "public",
    },
  ],
  [
    `chapters/${CHAPTER}`,
    {
      code: "intro",
      curriculumId: CURRICULUM,
      boardId: BOARD,
      grade: 7,
      subjectId: SUBJECT,
      titleEn: "Getting Started Drive",
      titleHi: "Getting Started Drive",
      chapterNumber: 1,
      order: 1,
      status: "draft",
      visibility: "private",
    },
  ],
  [
    `topics/${TOPIC}`,
    {
      code: "basics",
      chapterId: CHAPTER,
      curriculumId: CURRICULUM,
      boardId: BOARD,
      grade: 7,
      subjectId: SUBJECT,
      titleEn: "Counting Basics Drive",
      titleHi: "Counting Basics Drive",
      order: 1,
      status: "draft",
      visibility: "private",
    },
  ],
];

async function seedPublished(contentId, revisionId, revisionNumber, type, titleEn, payload) {
  const base = {
    contentId,
    revisionId,
    revisionNumber,
    type,
    curriculumId: CURRICULUM,
    chapterId: CHAPTER,
    topicId: TOPIC,
    boardId: BOARD,
    grade: 7,
    subjectId: SUBJECT,
    titleEn,
    titleHi: titleEn,
    language: "en",
    contributorUid: "seed-fixture",
    ownershipDeclaration: "Seed fixture for emulator browser drives only.",
    publishedAt: now,
    publishedBy: "seed-fixture",
  };
  await db.doc(`contentRevisions/${revisionId}`).set({ ...base, status: "published", ...payload }, { merge: true });
  await db.doc(`publishedContent/${contentId}`).set(
    {
      contentId,
      revisionId,
      type,
      curriculumId: CURRICULUM,
      chapterId: CHAPTER,
      topicId: TOPIC,
      boardId: BOARD,
      grade: 7,
      subjectId: SUBJECT,
      titleEn,
      titleHi: titleEn,
      language: "en",
      contributorUid: "seed-fixture",
      publishedBy: "seed-fixture",
      publishedAt: now,
      updatedAt: now,
      ...(type === "video" ? { videoSourceType: "external", externalVideoId: "dQw4w9WgXcQ" } : {}),
      ...(type === "note" ? { resourceKind: "summary", assetId: null } : {}),
    },
    { merge: true },
  );
}

for (const [path, data] of docs) {
  await db.doc(path).set({ ...data, createdAt: now, updatedAt: now }, { merge: true });
}

await seedPublished("learn-drive-lesson", "learn-drive-lesson-r1", 1, "lesson", "Counting Basics Lesson", {
  blocks: [
    { type: "heading", level: 2, text: "Counting" },
    { type: "paragraph", text: "Numbers help us count objects around us, one by one." },
    { type: "list", items: ["one", "two", "three"] },
  ],
});
await seedPublished("learn-drive-video", "learn-drive-video-r1", 1, "video", "Counting Video Drive", {});
await seedPublished("learn-drive-note", "learn-drive-note-r1", 1, "note", "Counting Summary Drive", {});

console.log(`seeded learning fixture board=${BOARD} curriculum=${CURRICULUM} topic=${TOPIC}`);
process.exit(0);
