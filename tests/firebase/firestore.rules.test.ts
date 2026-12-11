import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";
import { buildSeedDocuments } from "../../scripts/lib/seed-data";

const PROJECT_ID = "demo-gyanichacha";

let testEnv: RulesTestEnvironment;

function firestoreFor(context: RulesTestContext): Firestore {
  // rules-unit-testing exposes a compat-typed handle that interoperates with the
  // modular SDK at runtime.
  return context.firestore() as unknown as Firestore;
}

async function seedFirestore(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = firestoreFor(context);

    for (const document of buildSeedDocuments()) {
      await setDoc(doc(db, document.collection, document.id), {
        ...document.data,
      } as DocumentData);
    }
  });
}

function unauthenticatedDb(): Firestore {
  return firestoreFor(testEnv.unauthenticatedContext());
}

function authenticatedDb(uid: string, claims: Record<string, unknown> = {}): Firestore {
  return firestoreFor(testEnv.authenticatedContext(uid, claims));
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"),
    },
    storage: {
      rules: readFileSync(new URL("../../storage.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
  await seedFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("public curriculum access", () => {
  test("an unauthenticated visitor can read published public curriculum", async () => {
    const db = unauthenticatedDb();

    await assertSucceeds(getDoc(doc(db, "boards", "cbse")));
    await assertSucceeds(getDoc(doc(db, "curricula", "cbse-2026-2027-class-6-mathematics")));
    await assertSucceeds(
      getDoc(doc(db, "topics", "cbse-2026-2027-class-6-mathematics-chapter-1-topic-1")),
    );
  });

  test("draft curriculum is not readable by anonymous visitors or students", async () => {
    await assertFails(
      getDoc(doc(unauthenticatedDb(), "curricula", "cbse-2026-2027-class-6-draft")),
    );
    await assertFails(
      getDoc(
        doc(
          authenticatedDb("demo_student_001", { role: "student" }),
          "curricula",
          "cbse-2026-2027-class-6-draft",
        ),
      ),
    );
  });

  test("an administrator can read draft curriculum", async () => {
    await assertSucceeds(
      getDoc(
        doc(
          authenticatedDb("demo_admin_001", { role: "admin" }),
          "curricula",
          "cbse-2026-2027-class-6-draft",
        ),
      ),
    );
  });
});

describe("student profile access", () => {
  test("a student can read their own account and profile", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertSucceeds(getDoc(doc(db, "users", "demo_student_001")));
    await assertSucceeds(getDoc(doc(db, "studentProfiles", "demo_student_001")));
  });

  test("a student cannot read another student's profile or account", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertFails(getDoc(doc(db, "studentProfiles", "demo_student_002")));
    await assertFails(getDoc(doc(db, "users", "demo_student_002")));
  });

  test("an unauthenticated visitor cannot read private student information", async () => {
    const db = unauthenticatedDb();

    await assertFails(getDoc(doc(db, "studentProfiles", "demo_student_001")));
    await assertFails(getDoc(doc(db, "users", "demo_student_001")));
    await assertFails(getDoc(doc(db, "consents", "consent_demo_student_001")));
  });

  test("a student can update only permitted presentation fields", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertSucceeds(
      updateDoc(doc(db, "studentProfiles", "demo_student_001"), { displayName: "Updated Demo" }),
    );
    await assertFails(updateDoc(doc(db, "studentProfiles", "demo_student_001"), { xpTotal: 9999 }));
    await assertFails(
      updateDoc(doc(db, "studentProfiles", "demo_student_001"), { coinBalance: 9999 }),
    );
  });
});

describe("role and economy integrity", () => {
  test("a student cannot assign themselves administrator privileges", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertFails(updateDoc(doc(db, "users", "demo_student_001"), { role: "admin" }));
    await assertFails(
      setDoc(doc(db, "users", "demo_student_001"), { role: "admin" }, { merge: true }),
    );
  });

  test("a student cannot modify XP or coin ledgers", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertFails(
      setDoc(doc(db, "xpEvents", "forged-xp"), { uid: "demo_student_001", amount: 9999 }),
    );
    await assertFails(
      setDoc(doc(db, "coinTransactions", "forged-coins"), {
        uid: "demo_student_001",
        amount: 9999,
      }),
    );
  });

  test("a student cannot modify premium entitlements", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertFails(
      updateDoc(doc(db, "entitlements", "demo_student_001"), {
        status: "revoked",
      }),
    );
    await assertFails(
      setDoc(
        doc(db, "entitlements", "demo_student_001"),
        { status: "active", source: "admin_grant" },
        { merge: true },
      ),
    );
  });

  test("a student cannot manipulate leaderboard rankings", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertFails(
      updateDoc(doc(db, "leaderboards", "leaderboard_demo_weekly_cbse_6"), {
        entries: [{ rank: 1, anonymousId: "me", score: 999999 }],
      }),
    );
  });
});

describe("assessment key protection", () => {
  test("a student cannot read private question keys", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertFails(getDoc(doc(db, "questionKeys", "demo-question-001")));
  });

  test("an administrator cannot read question keys through client rules", async () => {
    const db = authenticatedDb("demo_admin_001", { role: "admin" });

    await assertFails(getDoc(doc(db, "questionKeys", "demo-question-001")));
  });
});

describe("parent and teacher relationships", () => {
  test("an unauthorized parent cannot access student data", async () => {
    const db = authenticatedDb("demo_parent_002", { role: "parent" });

    await assertFails(getDoc(doc(db, "studentProfiles", "demo_student_001")));
    await assertFails(getDoc(doc(db, "users", "demo_student_001")));
  });

  test("an active parent link grants access only to the linked student", async () => {
    const db = authenticatedDb("demo_parent_001", { role: "parent" });

    await assertSucceeds(getDoc(doc(db, "studentProfiles", "demo_student_001")));
    await assertFails(getDoc(doc(db, "studentProfiles", "demo_student_002")));
  });

  test("an assigned teacher can read only the assigned student", async () => {
    const db = authenticatedDb("demo_teacher_001", { role: "teacher" });

    await assertSucceeds(getDoc(doc(db, "studentProfiles", "demo_student_001")));
    await assertFails(getDoc(doc(db, "studentProfiles", "demo_student_002")));
  });

  test("a parent cannot create their own link then read student data", async () => {
    const db = authenticatedDb("demo_parent_002", { role: "parent" });

    await assertFails(
      setDoc(doc(db, "parentLinks", "demo_parent_002_demo_student_001"), {
        parentUid: "demo_parent_002",
        studentUid: "demo_student_001",
        status: "active",
      }),
    );
    await assertFails(getDoc(doc(db, "studentProfiles", "demo_student_001")));
  });
});

describe("administrative operations", () => {
  test("an administrator can read audit logs and update explicit platform settings", async () => {
    const db = authenticatedDb("demo_admin_001", { role: "admin" });

    await assertSucceeds(getDoc(doc(db, "auditLogs", "audit_demo_seed")));
    await assertSucceeds(
      updateDoc(doc(db, "platformSettings", "curriculum"), {
        publicationPolicy: "review-required-v2",
      }),
    );
  });

  test("a student cannot read audit logs or change platform settings", async () => {
    const db = authenticatedDb("demo_student_001", { role: "student" });

    await assertFails(getDoc(doc(db, "auditLogs", "audit_demo_seed")));
    await assertFails(
      updateDoc(doc(db, "platformSettings", "curriculum"), {
        publicationPolicy: "client-edited",
      }),
    );
  });
});
