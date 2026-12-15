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
 * Admin callable integration tests (Phase 5A, emulator-only).
 * Users are seeded through the Admin SDK (trusted path); every callable
 * rechecks the stored role server-side.
 */

const PROJECT_ID = "demo-gyanichacha";
const AUTH_EMULATOR_URL = "http://127.0.0.1:9099";

let app: FirebaseApp;
let auth: Auth;

const stamp = Date.now();
const password = "correct-horse-9";
const suffix = `${stamp}`;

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

let superAdmin: User;
let adminUser: User;
let editorUser: User;
let studentUser: User;

beforeAll(async () => {
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      authDomain: `${PROJECT_ID}.firebaseapp.com`,
      projectId: PROJECT_ID,
      appId: "1:000000000000:web:gyanichacha-demo",
    },
    `admin-integration-${stamp}`,
  );
  auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });

  const adminApp = getAdminApps()[0] ?? initializeAdminApp({ projectId: PROJECT_ID });
  const adminDb = getFirestore(adminApp);
  const adminAuth = getAdminAuth(adminApp);

  superAdmin = await registerAndVerify(`admin.super.${suffix}@example.com`);
  adminUser = await registerAndVerify(`admin.${suffix}@example.com`);
  editorUser = await registerAndVerify(`editor.${suffix}@example.com`);
  studentUser = await registerAndVerify(`admin.student.${suffix}@example.com`);

  const docs: [string, Record<string, unknown>][] = [
    [
      superAdmin.uid,
      {
        role: "super-admin",
        accountKind: "super-admin",
        accountStatus: "active",
        emailVerified: true,
        displayName: "Super Admin",
      },
    ],
    [
      adminUser.uid,
      {
        role: "admin",
        accountKind: "admin",
        accountStatus: "active",
        emailVerified: true,
        displayName: "Admin User",
      },
    ],
    [
      editorUser.uid,
      {
        role: "editor",
        accountKind: "staff",
        accountStatus: "active",
        emailVerified: true,
        displayName: "Editor User",
      },
    ],
    [
      studentUser.uid,
      {
        role: "student",
        accountKind: "adult-learner",
        accountStatus: "active",
        emailVerified: true,
        displayName: "Student User",
      },
    ],
  ];
  const base = Date.now();
  for (const [index, [uid, data]] of docs.entries()) {
    await adminDb.doc(`users/${uid}`).set({
      uid,
      email: "seeded@example.test",
      adminScopes: [],
      authProviders: ["password"],
      preferredInterfaceLanguage: "en",
      preferredContentLanguage: "en",
      mfaEnabled: false,
      schemaVersion: 1,
      createdAt: Timestamp.fromMillis(base + index * 1000),
      updatedAt: Timestamp.fromMillis(base + index * 1000),
      ...data,
    });
  }
  await adminAuth.setCustomUserClaims(superAdmin.uid, { role: "super-admin" });
  await adminAuth.setCustomUserClaims(adminUser.uid, { role: "admin" });
  await adminAuth.setCustomUserClaims(editorUser.uid, { role: "editor" });
  await adminAuth.setCustomUserClaims(studentUser.uid, { role: "student" });

  await adminDb.doc("boards/cbse").set({ status: "published", visibility: "public" });
  await adminDb.doc("curricula/c1").set({ status: "published", visibility: "public" });
  await adminDb.doc("curricula/c2").set({ status: "in_review", visibility: "private" });
  await adminDb.collection("auditLogs").add({
    action: "account_provisioned",
    actorUid: superAdmin.uid,
    subjectUid: studentUser.uid,
    source: "test-seed",
    createdAt: Timestamp.fromMillis(base + 10_000),
    schemaVersion: 1,
  });
});

afterAll(async () => {
  await signOut(auth).catch(() => undefined);
  await deleteApp(app).catch(() => undefined);
});

describe("admin authorization", () => {
  test("unauthenticated requests are rejected", async () => {
    const res = await call(null, "getAdminContext", {});
    expect(res.status).toBe(401);
  });

  test("students are denied admin operations", async () => {
    const ctx = await call(studentUser, "getAdminContext", {});
    expect(errorStatus(ctx)).toMatch(/PERMISSION_DENIED/);
    const list = await call(studentUser, "listAdminUsers", {});
    expect(errorStatus(list)).toMatch(/PERMISSION_DENIED/);
  });

  test("unverified accounts are rejected", async () => {
    const credential = await createUserWithEmailAndPassword(
      auth,
      `admin.unverified.${suffix}@example.com`,
      password,
    );
    const res = await call(credential.user, "getAdminContext", {});
    expect(errorStatus(res)).toMatch(/FAILED_PRECONDITION/);
    await credential.user.delete();
  });

  test("super-admin context carries the full permission set", async () => {
    const res = await call(superAdmin, "getAdminContext", {});
    expect(res.status).toBe(200);
    const data = resultData(res);
    expect(data.role).toBe("super-admin");
    expect(data.permissions).toContain("admin.bootstrap");
  });

  test("editor is denied overview and user directory (permission-specific)", async () => {
    const overview = await call(editorUser, "getAdminOverview", {});
    expect(errorStatus(overview)).toMatch(/PERMISSION_DENIED/);
    const list = await call(editorUser, "listAdminUsers", {});
    expect(errorStatus(list)).toMatch(/PERMISSION_DENIED/);
    // …but passes the admin.access gate itself.
    const ctx = await call(editorUser, "getAdminContext", {});
    expect(ctx.status).toBe(200);
  });

  test("overview counts come from stored records", async () => {
    const res = await call(adminUser, "getAdminOverview", {});
    expect(res.status).toBe(200);
    const counts = resultData(res).counts as Record<string, number>;
    expect(counts.boards).toBeGreaterThanOrEqual(1);
    expect(counts.curricula).toBeGreaterThanOrEqual(2);
    expect(counts.publishedCurricula).toBeGreaterThanOrEqual(1);
    expect(counts.pendingReviews).toBeGreaterThanOrEqual(1);
    expect(counts.administrators).toBeGreaterThanOrEqual(3);
    const recent = resultData(res).recentActivity as Record<string, unknown>[];
    expect(recent.some((e) => e.action === "account_provisioned")).toBe(true);
  }, 120_000);

  test("user directory paginates and excludes sensitive fields", async () => {
    const page1 = await call(adminUser, "listAdminUsers", { limit: 2 });
    expect(page1.status).toBe(200);
    const users1 = resultData(page1).users as Record<string, unknown>[];
    expect(users1.length).toBe(2);
    for (const row of users1) {
      expect(Object.keys(row)).not.toContain("email");
      expect(Object.keys(row)).not.toContain("photoURL");
    }
    const cursor = resultData(page1).nextCursor as string;
    expect(cursor).toBeTruthy();
    const page2 = await call(adminUser, "listAdminUsers", { limit: 2, cursor });
    const users2 = resultData(page2).users as Record<string, unknown>[];
    expect(users2.length).toBeGreaterThan(0);
    const ids1 = new Set(users1.map((u) => u.uid));
    expect(users2.every((u) => !ids1.has(u.uid))).toBe(true);
  }, 120_000);

  test("audit log listing is admin-only and paginated-read shape is minimal", async () => {
    const denied = await call(studentUser, "listAdminAuditLogs", {});
    expect(errorStatus(denied)).toMatch(/PERMISSION_DENIED/);

    const res = await call(superAdmin, "listAdminAuditLogs", { limit: 5 });
    expect(res.status).toBe(200);
    const entries = resultData(res).entries as Record<string, unknown>[];
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(Object.keys(entry)).not.toContain("grantedRole");
    }
  }, 120_000);

  test("cloud tester administration: list/grant/revoke with authorization", async () => {
    const list = await call(superAdmin, "listCloudTesters", {});
    expect(list.status).toBe(200);
    const rows = resultData(list).testers as Record<string, unknown>[];
    expect(rows.some((r) => r.uid === superAdmin.uid)).toBe(true);

    const denied = await call(editorUser, "listCloudTesters", {});
    expect(errorStatus(denied)).toMatch(/PERMISSION_DENIED/);

    // Unverified identity cannot be granted.
    const unverified = await createUserWithEmailAndPassword(
      auth,
      `tester.unverified.${suffix}@example.com`,
      password,
    );
    const unverifiedGrant = await call(superAdmin, "grantCloudTester", {
      uid: unverified.user.uid,
      days: 7,
      adultConfirmed: true,
    });
    expect(errorStatus(unverifiedGrant)).toMatch(/FAILED_PRECONDITION/);

    // Missing adult confirmation is rejected by schema.
    const noConfirm = await call(superAdmin, "grantCloudTester", {
      uid: studentUser.uid,
      days: 7,
    });
    expect(errorStatus(noConfirm)).toMatch(/INVALID_ARGUMENT/);

    const granted = await call(superAdmin, "grantCloudTester", {
      uid: studentUser.uid,
      days: 7,
      adultConfirmed: true,
    });
    expect(granted.status).toBe(200);
    expect(resultData(granted).uid).toBe(studentUser.uid);

    const adminApp = getAdminApps()[0]!;
    const db = getFirestore(adminApp);
    const memberSnap = await db.doc(`stagingTesters/${studentUser.uid}`).get();
    expect(memberSnap.exists).toBe(true);
    expect(memberSnap.data()?.status).toBe("active");
    expect(memberSnap.data()?.grantedByUid).toBe(superAdmin.uid);

    const revoked = await call(superAdmin, "revokeCloudTester", { uid: studentUser.uid });
    expect(revoked.status).toBe(200);
    const after = await db.doc(`stagingTesters/${studentUser.uid}`).get();
    expect(after.data()?.status).toBe("revoked");

    const audits = await call(superAdmin, "listAdminAuditLogs", { limit: 20 });
    const actions = (resultData(audits).entries as Record<string, unknown>[]).map(
      (e) => e.action,
    );
    expect(actions).toContain("cloud_staging_tester_granted");
    expect(actions).toContain("cloud_staging_tester_revoked");
  }, 240_000);

  test("suspended administrators are denied", async () => {
    const adminApp = getAdminApps()[0]!;
    const db = getFirestore(adminApp);
    await db.doc(`users/${adminUser.uid}`).update({ accountStatus: "suspended" });
    try {
      const fresh = await signInWithEmailAndPassword(auth, `admin.${suffix}@example.com`, password);
      const res = await call(fresh.user, "getAdminContext", {});
      expect(errorStatus(res)).toMatch(/PERMISSION_DENIED/);
    } finally {
      await db
        .doc(`users/${adminUser.uid}`)
        .update({ accountStatus: "active" })
        .catch(() => undefined);
    }
  });
});
