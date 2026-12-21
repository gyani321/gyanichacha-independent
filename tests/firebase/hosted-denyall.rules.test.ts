import { readFileSync } from "node:fs";
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, describe, test } from "vitest";

/**
 * Phase 6.1 (blocker B1): the hosted Spark project runs deny-all Firestore
 * rules (`firestore.hosted.rules`, owner-verified in Console 2026-12-16).
 * This suite loads THAT file and proves every client read/write is denied
 * for authenticated and unauthenticated clients across the collections the
 * hosted workflows touch. Backend integration suites (Admin SDK callables)
 * prove the same workflows succeed server-side under these rules.
 */

const PROJECT_ID = "demo-gyanichacha";
let testEnv: RulesTestEnvironment;

function firestoreFor(context: RulesTestContext): Firestore {
  return context.firestore() as unknown as Firestore;
}

const COLLECTIONS = [
  "users",
  "studentProfiles",
  "parentLinks",
  "consents",
  "boards",
  "curricula",
  "subjects",
  "chapters",
  "topics",
  "publishedContent",
  "contentRevisions",
  "learningProgress",
  "learningBookmarks",
  "learnerState",
  "progressReports", "notifications", "learningPreferences", "reportJobs", "reportMail", "reportingSettings", "reportAnnouncements", "studyIntervals",
  "tutorHistory", "tutorSettings", "tutorDaily", "tutorUsage",
  "stagingTesters",
  "questionKeys",
  "contentReports", "reportLimits", "contentControls", "assessmentRevisions", "assessments", "contributorProfiles",
] as const;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(new URL("../../firestore.hosted.rules", import.meta.url), "utf8"),
    },
  });
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = firestoreFor(context);
    for (const name of COLLECTIONS) {
      await setDoc(doc(db, name, "seed_doc"), {
        uid: "someone-else",
        status: "published",
        visibility: "public",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("hosted deny-all rules (firestore.hosted.rules)", () => {
  test("authenticated client cannot read any hosted-workflow collection", async () => {
    const db = firestoreFor(testEnv.authenticatedContext("adult-user", { role: "student" }));
    for (const name of COLLECTIONS) {
      await assertFails(getDoc(doc(db, name, "seed_doc")));
    }
  });

  test("authenticated client cannot write any hosted-workflow collection", async () => {
    const db = firestoreFor(testEnv.authenticatedContext("adult-user", { role: "student" }));
    for (const name of COLLECTIONS) {
      await assertFails(
        setDoc(doc(db, name, "client_write"), { uid: "adult-user", tampered: true }),
      );
      await assertFails(addDoc(collection(db, name), { uid: "adult-user" }));
    }
  });

  test("admin-claim client is still denied (no client-side privilege path)", async () => {
    const db = firestoreFor(testEnv.authenticatedContext("admin-user", { role: "admin" }));
    await assertFails(getDoc(doc(db, "users", "seed_doc")));
    await assertFails(getDocs(collection(db, "publishedContent")));
    await assertFails(
      setDoc(doc(db, "learningProgress", "x_y"), { state: "completed" }),
    );
  });

  test("unauthenticated client is denied everywhere", async () => {
    const db = firestoreFor(testEnv.unauthenticatedContext());
    await assertFails(getDoc(doc(db, "boards", "seed_doc")));
    await assertFails(getDoc(doc(db, "publishedContent", "seed_doc")));
    await assertFails(setDoc(doc(db, "users", "seed_doc"), { role: "super-admin" }));
  });
});
