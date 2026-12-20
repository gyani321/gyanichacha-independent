import { test, expect, vi } from "vitest";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { initializeApp } from "firebase-admin/app";
import { assertRouteCloudAccess, hasBackendHandler } from "@/server/backend-handlers";
import { _assessmentCallableNames } from "../../functions/src/modules/learning/assessments";

vi.mock("server-only", () => ({}));
// Exercise the route's cloud membership branch with only a local Admin database.
vi.mock("@/lib/firebase/capabilities", () => ({
  getFirebaseCapabilities: () => ({ mode: "cloud-dev" }),
}));
vi.mock("@/lib/firebase/admin", () => ({ getAdminDb: () => store }));
const store = getFirestore(initializeApp({ projectId: "demo-gyanichacha" }, "phase71-route"));

test("compiled handlers and route staging membership checks", async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  const ref = store.collection("stagingTesters").doc();
  const uid = ref.id;
  const auth = { uid, token: { email_verified: true } };
  for (const name of [
    ..._assessmentCallableNames,
    "reportContent","contentModeration","getPublishingAccess","setPublishingAccess",
    "studentBilling",
    "billingAdmin",
    "getMembership",
    "membershipAdmin",
    "configureMembership",
  ]) {
    expect(hasBackendHandler(name), name).toBe(true);
    await expect(assertRouteCloudAccess(name, auth)).rejects.toMatchObject({
      status: "permission-denied",
    });
  }
  const membership = {
    uid,
    status: "active",
    emailVerified: true,
    expiresAt: Timestamp.fromMillis(Date.now() + 600000),
  };
  for (const patch of [
    { status: "suspended" },
    { uid: "other" },
    { emailVerified: false },
    { expiresAt: Timestamp.fromMillis(1) },
  ]) {
    await ref.set({ ...membership, ...patch });
    await expect(assertRouteCloudAccess("listLeaderboard", auth)).rejects.toMatchObject({
      status: "permission-denied",
    });
  }
  await ref.set(membership);
  await expect(assertRouteCloudAccess("listLeaderboard", auth)).resolves.toBeUndefined();
  await store.doc("users/" + uid).set({ accountStatus: "suspended" });
  await expect(assertRouteCloudAccess("listLeaderboard", auth)).rejects.toMatchObject({
    status: "permission-denied",
  });
});
