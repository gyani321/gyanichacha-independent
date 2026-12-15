import { getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { db, writeAudit } from "../accounts/provisioning";
import { isActiveCloudStagingAccess } from "../accounts/state-machine";
import { requireAdmin } from "./admin";

/**
 * Cloud staging tester administration (Phase 5J.4). Super-admin only
 * (`admin.bootstrap`): lists Firebase Auth identities with provisioning +
 * staging-membership state, and grants/extends/revokes membership.
 * Membership grants NO role by itself — provisioning and role assignment
 * stay separate server operations (existing CLI bootstrap tools preserved).
 * Adult status is an explicit admin confirmation on grant; a verified
 * email alone never establishes age, and nothing here auto-grants anyone.
 */

function adminAuth() {
  const app: App = getApps()[0] ?? initializeApp();
  return getAuth(app);
}

function isoOf(value: unknown): string | null {
  const candidate = value as { toDate?: () => Date } | undefined;
  if (candidate?.toDate) return candidate.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return null;
}

export const listCloudTesters = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  await requireAdmin(request, "admin.bootstrap");
  const auth = adminAuth();
  const store = db();
  const MAX_PAGES = 3;
  const identities: { uid: string; email: string | null; emailVerified: boolean; disabled: boolean }[] = [];
  let pageToken: string | undefined;
  let truncated = false;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await auth.listUsers(200, pageToken);
    for (const user of result.users) {
      identities.push({
        uid: user.uid,
        email: user.email ?? null,
        emailVerified: user.emailVerified === true,
        disabled: user.disabled === true,
      });
    }
    pageToken = result.pageToken;
    if (!pageToken) break;
    if (page === MAX_PAGES - 1) truncated = true;
  }

  const userRefs = identities.map((i) => store.doc(`users/${i.uid}`));
  const testerRefs = identities.map((i) => store.doc(`stagingTesters/${i.uid}`));
  const [userSnaps, testerSnaps] = await Promise.all([
    store.getAll(...userRefs),
    store.getAll(...testerRefs),
  ]);
  const now = Date.now();
  const testers = identities.map((identity, index) => {
    const userData = userSnaps[index]?.exists ? (userSnaps[index]!.data() as Record<string, unknown>) : null;
    const membershipDoc = testerSnaps[index]?.exists
      ? (testerSnaps[index]!.data() as Record<string, unknown>)
      : null;
    return {
      uid: identity.uid,
      email: identity.email,
      emailVerified: identity.emailVerified,
      disabled: identity.disabled,
      provisioned: userData !== null,
      role: typeof userData?.role === "string" ? userData.role : null,
      accountStatus: typeof userData?.accountStatus === "string" ? userData.accountStatus : null,
      membership: membershipDoc
        ? {
            status: typeof membershipDoc.status === "string" ? membershipDoc.status : null,
            expiresAt: isoOf(membershipDoc.expiresAt),
            grantedByUid:
              typeof membershipDoc.grantedByUid === "string" ? membershipDoc.grantedByUid : null,
            activeNow: isActiveCloudStagingAccess(membershipDoc, identity.uid, now),
          }
        : null,
    };
  });
  return { testers, truncated };
});

const grantSchema = z
  .object({
    uid: z.string().trim().min(1).max(200),
    days: z.number().int().min(1).max(365),
    // Explicit adult confirmation by the granting Super Admin. Email
    // verification alone does not establish age (see header).
    adultConfirmed: z.literal(true),
  })
  .strict();

export const grantCloudTester = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "admin.bootstrap");
  const input = parseInput(grantSchema, request.data ?? {});
  const auth = adminAuth();
  let user;
  try {
    user = await auth.getUser(input.uid);
  } catch {
    throw new HttpsError("not-found", "No Firebase identity exists for this UID.");
  }
  if (!user.emailVerified) {
    throw new HttpsError(
      "failed-precondition",
      "Refusing staging membership for an unverified identity. Ask the tester to verify their email first.",
    );
  }
  if (user.disabled) {
    throw new HttpsError("failed-precondition", "Refusing staging membership for a disabled identity.");
  }
  const store = db();
  const ref = store.doc(`stagingTesters/${input.uid}`);
  const expiresAt = new Date(Date.now() + input.days * 24 * 60 * 60 * 1000);
  await store.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    tx.set(ref, {
      uid: input.uid,
      email: user.email ?? null,
      status: "active",
      emailVerified: true,
      grantedByUid: caller.uid,
      grantedBySource: "admin-users-access",
      adultConfirmedByUid: caller.uid,
      expiresAt,
      ...(existing.exists
        ? {}
        : { createdAt: FieldValue.serverTimestamp() }),
      updatedAt: FieldValue.serverTimestamp(),
      schemaVersion: 1,
    });
    await writeAudit(tx, {
      action: "cloud_staging_tester_granted",
      actorUid: caller.uid,
      subjectUid: input.uid,
      expiresAt,
      source: "admin-users-access",
    });
  });
  return { uid: input.uid, expiresAt: expiresAt.toISOString(), extended: true };
});

const revokeSchema = z.object({ uid: z.string().trim().min(1).max(200) }).strict();

export const revokeCloudTester = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "admin.bootstrap");
  const input = parseInput(revokeSchema, request.data ?? {});
  const store = db();
  const ref = store.doc(`stagingTesters/${input.uid}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new HttpsError("failed-precondition", "No staging membership exists to revoke.");
    }
    tx.update(ref, { status: "revoked", updatedAt: FieldValue.serverTimestamp() });
    await writeAudit(tx, {
      action: "cloud_staging_tester_revoked",
      actorUid: caller.uid,
      subjectUid: input.uid,
      source: "admin-users-access",
    });
  });
  return { uid: input.uid, revoked: true };
});
