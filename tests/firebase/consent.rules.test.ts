import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, Timestamp, updateDoc, type Firestore } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";

/**
 * Guardian/consent rules (Phase 4B.3): a parent may read a guardian-managed
 * learner profile ONLY with an active link AND granted, unexpired consent.
 */

const PROJECT_ID = "demo-gyanichacha";
const FUTURE = Timestamp.fromDate(new Date(Date.now() + 365 * 24 * 3600 * 1000));
const PAST = Timestamp.fromDate(new Date(Date.now() - 1000));

let testEnv: RulesTestEnvironment;

function firestoreFor(context: RulesTestContext): Firestore {
  return context.firestore() as unknown as Firestore;
}

function parentDb(uid = "parent_1"): Firestore {
  return firestoreFor(testEnv.authenticatedContext(uid, { role: "parent" }));
}

async function seedGuardianData(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = firestoreFor(context);
    const docs: [string, string, Record<string, unknown>][] = [
      // Granted learner for parent_1
      [
        "studentProfiles",
        "learner_granted",
        {
          uid: "learner_granted",
          accountKind: "guardian-managed-learner",
          guardianUid: "parent_1",
          status: "active",
          displayName: "Granted Learner",
          consentId: "consent_learner_granted",
          xpTotal: 0,
          coinBalance: 0,
          level: 1,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        },
      ],
      [
        "parentLinks",
        "parent_1_learner_granted",
        {
          parentUid: "parent_1",
          studentUid: "learner_granted",
          status: "active",
          consentId: "consent_learner_granted",
        },
      ],
      [
        "consents",
        "consent_learner_granted",
        {
          subjectUid: "learner_granted",
          guardianUid: "parent_1",
          consentType: "platform_use",
          policyVersion: "dev-2026-12-11",
          status: "granted",
          verificationMethod: "synthetic_emulator_fixture",
          grantedAt: Timestamp.now(),
          expiresAt: FUTURE,
        },
      ],
      // Pending-consent learner for parent_1
      [
        "studentProfiles",
        "learner_pending",
        {
          uid: "learner_pending",
          accountKind: "guardian-managed-learner",
          guardianUid: "parent_1",
          status: "pending_consent",
          displayName: "Pending Learner",
          consentId: "consent_learner_pending",
          xpTotal: 0,
          coinBalance: 0,
          level: 1,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        },
      ],
      [
        "parentLinks",
        "parent_1_learner_pending",
        {
          parentUid: "parent_1",
          studentUid: "learner_pending",
          status: "pending",
          consentId: "consent_learner_pending",
        },
      ],
      [
        "consents",
        "consent_learner_pending",
        {
          subjectUid: "learner_pending",
          guardianUid: "parent_1",
          consentType: "platform_use",
          policyVersion: "dev-2026-12-11",
          status: "pending_consent",
          verificationMethod: "synthetic_emulator_fixture",
          grantedAt: null,
          expiresAt: null,
        },
      ],
    ];
    for (const [collection, id, data] of docs) {
      await setDoc(doc(db, collection, id), data);
    }
  });
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedGuardianData();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("guardian-managed learner access", () => {
  test("parent can read a learner with active link and granted consent", async () => {
    await assertSucceeds(getDoc(doc(parentDb(), "studentProfiles", "learner_granted")));
  });

  test("pending consent does not authorize profile access", async () => {
    await assertFails(getDoc(doc(parentDb(), "studentProfiles", "learner_pending")));
  });

  test("an unrelated parent cannot read the learner", async () => {
    await assertFails(getDoc(doc(parentDb("parent_2"), "studentProfiles", "learner_granted")));
  });

  test("withdrawn consent denies subsequent reads", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = firestoreFor(context);
      await updateDoc(doc(db, "consents", "consent_learner_granted"), { status: "withdrawn" });
      await updateDoc(doc(db, "parentLinks", "parent_1_learner_granted"), { status: "revoked" });
    });
    await assertFails(getDoc(doc(parentDb(), "studentProfiles", "learner_granted")));
  });

  test("expired consent denies reads even with an active link", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = firestoreFor(context);
      await updateDoc(doc(db, "consents", "consent_learner_granted"), { expiresAt: PAST });
    });
    await assertFails(getDoc(doc(parentDb(), "studentProfiles", "learner_granted")));
  });

  test("clients cannot write consent, link, or profile relationship fields", async () => {
    const db = parentDb();
    await assertFails(
      setDoc(doc(db, "consents", "consent_forged"), {
        subjectUid: "learner_granted",
        guardianUid: "parent_1",
        status: "granted",
      }),
    );
    await assertFails(
      setDoc(doc(db, "parentLinks", "parent_1_forged"), {
        parentUid: "parent_1",
        studentUid: "learner_granted",
        status: "active",
      }),
    );
    await assertFails(
      setDoc(doc(db, "studentProfiles", "learner_forged"), {
        uid: "learner_forged",
        guardianUid: "parent_1",
        accountKind: "guardian-managed-learner",
        xpTotal: 0,
        coinBalance: 0,
      }),
    );
    await assertFails(updateDoc(doc(db, "users", "parent_1"), { role: "admin" }));
  });

  test("clients cannot self-create account or profile documents (server-only provisioning)", async () => {
    const studentDb = firestoreFor(
      testEnv.authenticatedContext("new_student_1", { role: "student" }),
    );
    await assertFails(
      setDoc(doc(studentDb, "users", "new_student_1"), {
        uid: "new_student_1",
        role: "student",
        accountStatus: "active",
        email: "new@example.com",
      }),
    );
    await assertFails(
      setDoc(doc(studentDb, "studentProfiles", "new_student_1"), {
        uid: "new_student_1",
        xpTotal: 0,
        coinBalance: 0,
        level: 1,
        boardId: "cbse",
        grade: 6,
      }),
    );
  });
});
