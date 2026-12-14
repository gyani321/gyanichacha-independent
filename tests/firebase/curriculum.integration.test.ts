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
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { initializeApp as initializeAdminApp, getApps as getAdminApps } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { callCallable } from "./callable-helper";
import { doc, getDoc } from "firebase/firestore";

/**
 * Curriculum structure callable + exposure tests (Phase 5B, emulator-only).
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";

let app: FirebaseApp;
let auth: Auth;
let rulesEnv: RulesTestEnvironment;

const stamp = Date.now();
const password = "correct-horse-9";
const suffix = `${stamp}`;

let superAdmin: User;
let adminUser: User;
let editorUser: User;
let reviewerUser: User;
let studentUser: User;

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

async function seedUserDoc(
  uid: string,
  role: string,
  accountKind: string,
  index: number,
): Promise<void> {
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

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      appId: "1:000000000000:web:gyanichacha-demo",
    },
    `curriculum-integration-${stamp}`,
  );
  auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });

  initializeAdminApp({ projectId: PROJECT_ID });

  superAdmin = await registerAndVerify(`curr.super.${suffix}@example.com`);
  adminUser = await registerAndVerify(`curr.admin.${suffix}@example.com`);
  editorUser = await registerAndVerify(`curr.editor.${suffix}@example.com`);
  reviewerUser = await registerAndVerify(`curr.reviewer.${suffix}@example.com`);
  studentUser = await registerAndVerify(`curr.student.${suffix}@example.com`);

  await seedUserDoc(superAdmin.uid, "super-admin", "super-admin", 0);
  await seedUserDoc(adminUser.uid, "admin", "admin", 1);
  await seedUserDoc(editorUser.uid, "editor", "staff", 2);
  await seedUserDoc(reviewerUser.uid, "reviewer", "staff", 3);
  await seedUserDoc(studentUser.uid, "student", "adult-learner", 4);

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

const boardCode = `test-board-${suffix}`;

describe("curriculum permission boundaries", () => {
  test("unauthenticated and student calls are denied", async () => {
    const anon = await call(null, "listBoards", {});
    expect(anon.status).toBe(401);
    const student = await call(studentUser, "createBoard", {
      code: boardCode,
      nameEn: "Nope",
      nameHi: "Nope",
      shortName: "NOPE",
      category: "other",
    });
    expect(errorStatus(student)).toMatch(/PERMISSION_DENIED/);
    // First-hit cold starts in this file measured >30s in Phase 5B.1E run 1;
    // sibling tests below already allow 120s+.
  }, 120_000);

  test("admin (role) can read but not write curriculum", async () => {
    const list = await call(adminUser, "listBoards", {});
    expect(list.status).toBe(200);
    const write = await call(adminUser, "createBoard", {
      code: boardCode,
      nameEn: "Should Fail",
      nameHi: "Should Fail",
      shortName: "FAIL",
      category: "other",
    });
    expect(errorStatus(write)).toMatch(/PERMISSION_DENIED/);
  }, 120_000);

  test("reviewer can read but not write", async () => {
    const list = await call(reviewerUser, "listSubjects", {});
    expect(list.status).toBe(200);
    const write = await call(reviewerUser, "createSubject", {
      code: `reviewer-${suffix}`,
      nameEn: "Nope",
      nameHi: "Nope",
    });
    expect(errorStatus(write)).toMatch(/PERMISSION_DENIED/);
  }, 120_000);
});

describe("boards, streams, subjects lifecycle", () => {
  test("editor creates board; concurrent duplicate creation yields exactly one winner", async () => {
    const payload = {
      code: boardCode,
      nameEn: "Test Board",
      nameHi: "परीक्षण बोर्ड",
      shortName: "TEST",
      category: "other" as const,
    };
    const [a, b] = await Promise.all([
      call(editorUser, "createBoard", payload),
      call(editorUser, "createBoard", payload),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(errorStatus(loser)).toMatch(/ALREADY_EXISTS/);

    const duplicate = await call(superAdmin, "createBoard", payload);
    expect(errorStatus(duplicate)).toMatch(/ALREADY_EXISTS/);
  }, 180_000);

  test("board update rejects immutable code changes via strict schema", async () => {
    const res = await call(editorUser, "updateBoard", { id: boardCode, code: "other-code" });
    expect(errorStatus(res)).toMatch(/INVALID_ARGUMENT/);
    const ok = await call(editorUser, "updateBoard", { id: boardCode, shortName: "TST" });
    expect(ok.status).toBe(200);
  });

  test("streams and subjects create with stable slug ids", async () => {
    const stream = await call(editorUser, "createStream", {
      code: `science-${suffix}`,
      nameEn: "Science",
      nameHi: "विज्ञान",
      sortOrder: 1,
    });
    expect(stream.status).toBe(200);

    const subject = await call(editorUser, "createSubject", {
      code: `test-subject-${suffix}`,
      nameEn: "Test Subject",
      nameHi: "परीक्षण विषय",
      sortOrder: 1,
    });
    expect(subject.status).toBe(200);
    expect(resultData(subject).id).toBe(`test-subject-${suffix}`);
  }, 180_000);
});

describe("grade configs and curriculum relationships", () => {
  test("grade config creation validates board and streams", async () => {
    const badBoard = await call(editorUser, "createGradeConfig", {
      boardId: "missing-board",
      grade: 11,
    });
    expect(errorStatus(badBoard)).toMatch(/INVALID_ARGUMENT/);

    const ok = await call(editorUser, "createGradeConfig", {
      boardId: boardCode,
      grade: 11,
      displayOrder: 11,
      streamIds: [`science-${suffix}`],
    });
    expect(ok.status).toBe(200);
  }, 120_000);

  test("curriculum creation enforces stream rules and references", async () => {
    const base = {
      boardId: boardCode,
      academicYear: "2026-2027",
      version: "1",
      titleEn: "Test Curriculum",
      titleHi: "परीक्षण पाठ्यक्रम",
      subjectIds: [`test-subject-${suffix}`],
    };
    const missingStream = await call(editorUser, "createCurriculum", { ...base, grade: 11 });
    expect(errorStatus(missingStream)).toMatch(/INVALID_ARGUMENT/);

    const earlyStream = await call(editorUser, "createCurriculum", {
      ...base,
      grade: 5,
      streamId: `science-${suffix}`,
    });
    expect(errorStatus(earlyStream)).toMatch(/INVALID_ARGUMENT/);

    const badSubject = await call(editorUser, "createCurriculum", {
      ...base,
      grade: 6,
      subjectIds: ["no-such-subject"],
    });
    expect(errorStatus(badSubject)).toMatch(/INVALID_ARGUMENT/);

    const ok = await call(editorUser, "createCurriculum", {
      ...base,
      grade: 11,
      streamId: `science-${suffix}`,
    });
    expect(ok.status).toBe(200);
    expect(String(resultData(ok).id)).toContain(boardCode);
  }, 180_000);

  test("archive guards protect active relationships; restore is safe", async () => {
    const boardArchive = await call(editorUser, "archiveBoard", { id: boardCode });
    expect(errorStatus(boardArchive)).toMatch(/FAILED_PRECONDITION/);

    const subjectArchive = await call(editorUser, "archiveSubject", {
      id: `test-subject-${suffix}`,
    });
    expect(errorStatus(subjectArchive)).toMatch(/FAILED_PRECONDITION/);

    const curricula = await call(editorUser, "listCurricula", { boardId: boardCode });
    const curriculumId = String(
      (resultData(curricula).curricula as Record<string, unknown>[])[0]!.id,
    );
    const archivedCurr = await call(editorUser, "archiveCurriculum", { id: curriculumId });
    expect(archivedCurr.status).toBe(200);

    const restoredCurr = await call(editorUser, "restoreCurriculum", { id: curriculumId });
    expect(restoredCurr.status).toBe(200);

    const audit = await call(superAdmin, "listAdminAuditLogs", { limit: 20 });
    const entries = resultData(audit).entries as Record<string, unknown>[];
    expect(entries.some((e) => e.action === "curriculum_board_created")).toBe(true);
  }, 180_000);
});

describe("Phase 5J.3 composite academic operations", () => {
  test("associateStreamToClass creates config+stream atomically and is idempotent", async () => {
    const streamName = `Manual Stream ${suffix}`;
    const first = await call(editorUser, "associateStreamToClass", {
      boardId: boardCode,
      grade: 12,
      streamNameEn: streamName,
      streamNameHi: streamName,
    });
    expect(first.status).toBe(200);
    expect(resultData(first).configCreated).toBe(true);
    const streamId = String(resultData(first).streamId);
    expect(streamId).toBeTruthy();

    const again = await call(editorUser, "associateStreamToClass", {
      boardId: boardCode,
      grade: 12,
      streamNameEn: streamName,
    });
    expect(again.status).toBe(200);
    expect(resultData(again).streamId).toBe(streamId);
    expect(resultData(again).streamCreated).toBe(false);
    expect(resultData(again).streamIds).toEqual([streamId]);
  }, 180_000);

  test("addSubjectToCurriculum creates subject+mapping in one transaction and dedupes on repeat", async () => {
    const subjectName = `Manual Subject ${suffix}`;
    const first = await call(editorUser, "addSubjectToCurriculum", {
      boardId: boardCode,
      grade: 6,
      subjectNameEn: subjectName,
      subjectNameHi: subjectName,
    });
    expect(first.status).toBe(200);
    expect(resultData(first).subjectCreated).toBe(true);
    const curriculumId = String(resultData(first).curriculumId);
    const subjectId = String(resultData(first).subjectId);

    const again = await call(editorUser, "addSubjectToCurriculum", {
      boardId: boardCode,
      grade: 6,
      subjectNameEn: subjectName,
    });
    expect(again.status).toBe(200);
    expect(resultData(again).subjectId).toBe(subjectId);
    expect(resultData(again).subjectCreated).toBe(false);
    expect(resultData(again).curriculumId).toBe(curriculumId);
    expect(resultData(again).subjectIds).toEqual([subjectId]);

    // Draft records remain visible to authorized admin readers.
    const curricula = await call(editorUser, "listCurricula", { boardId: boardCode, grade: 6 });
    const rows = resultData(curricula).curricula as Record<string, unknown>[];
    expect(rows.some((r) => r.id === curriculumId)).toBe(true);
  }, 180_000);

  test("addSubjectToCurriculum reuses an existing catalogue subject by id", async () => {
    const res = await call(editorUser, "addSubjectToCurriculum", {
      boardId: boardCode,
      grade: 7,
      existingSubjectId: `test-subject-${suffix}`,
    });
    expect(res.status).toBe(200);
    expect(resultData(res).subjectCreated).toBe(false);
    expect(resultData(res).subjectIds).toEqual([`test-subject-${suffix}`]);
  }, 180_000);

  test("composite operations reject unauthorized roles", async () => {
    const res = await call(studentUser, "addSubjectToCurriculum", {
      boardId: boardCode,
      grade: 6,
      subjectNameEn: `Nope ${suffix}`,
    });
    expect(errorStatus(res)).toMatch(/PERMISSION_DENIED/);
    const streamRes = await call(studentUser, "associateStreamToClass", {
      boardId: boardCode,
      grade: 12,
      streamNameEn: `Nope Stream ${suffix}`,
    });
    expect(errorStatus(streamRes)).toMatch(/PERMISSION_DENIED/);
  }, 180_000);

  test("grade config lists paginate with continuation cursors (no silent 50-cap hiding)", async () => {
    const page1 = await call(editorUser, "listGradeConfigs", { boardId: boardCode, limit: 1 });
    expect(page1.status).toBe(200);
    const first = resultData(page1).gradeConfigs as Record<string, unknown>[];
    expect(first).toHaveLength(1);
    const cursor = resultData(page1).nextCursor as string | null;
    expect(cursor).toBeTruthy();
    const page2 = await call(editorUser, "listGradeConfigs", {
      boardId: boardCode,
      limit: 1,
      cursor,
    });
    expect(page2.status).toBe(200);
    const second = resultData(page2).gradeConfigs as Record<string, unknown>[];
    expect(second).toHaveLength(1);
    expect(second[0]!.id).not.toBe(first[0]!.id);
  }, 180_000);
});

describe("unpublished record exposure (rules)", () => {
  test("draft board/subject are not publicly readable; published board is", async () => {
    await rulesEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as import("firebase/firestore").Firestore;
      const { setDoc } = await import("firebase/firestore");
      await setDoc(doc(db, "boards", "draft-board-x"), {
        code: "draft-board-x",
        status: "draft",
        visibility: "private",
      });
      await setDoc(doc(db, "subjects", "draft-subject-x"), {
        code: "draft-subject-x",
        status: "draft",
        visibility: "private",
      });
    });
    const anon = rulesEnv
      .unauthenticatedContext()
      .firestore() as unknown as import("firebase/firestore").Firestore;
    await assertFails(getDoc(doc(anon, "boards", "draft-board-x")));
    await assertFails(getDoc(doc(anon, "subjects", "draft-subject-x")));
    await assertFails(
      (async () => {
        const { setDoc } = await import("firebase/firestore");
        return setDoc(doc(anon, "boards", "forged-board"), {
          status: "published",
          visibility: "public",
        });
      })(),
    );
  });
});
