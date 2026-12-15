import { createHash } from "node:crypto";
import { initializeApp, getApps, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue, type Firestore } from "firebase-admin/firestore";
import { onCall, type CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import {
  getFunctionsEnvironment,
  getProjectId,
  isSyntheticEmulatorEnvironment,
} from "../../config/env";
import { requireAuthenticated } from "../../middleware/auth";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import {
  canTransition,
  computeEffectiveAccess,
  isActiveCloudStagingAccess,
  effectiveConsentStatus,
  isConsentStatus,
  type ConsentStatus,
} from "./state-machine";

/**
 * Account provisioning + guardian/consent functions (Phase 4B.3).
 *
 * Emulator-only by backend enforcement: every callable refuses unless the
 * runtime is the demo Auth/Firestore emulator. These functions are NOT
 * deployed to the live project. Synthetic verification simulates a guardian
 * verification step for testing state transitions only â€” it accepts no
 * client-provided "verified" flag and must never be treated as real-world
 * guardian verification or legal parental consent.
 */

export const CONSENT_NOTICE_VERSION = "dev-2026-12-11";
const CONSENT_VALIDITY_MS = 365 * 24 * 60 * 60 * 1000;

let adminApp: App | undefined;
function adminAppInstance(): App {
  const existing = getApps()[0];
  adminApp = existing ?? initializeApp();
  return adminApp;
}
export function db(): Firestore {
  return getFirestore(adminAppInstance());
}

export function assertSyntheticEmulatorOnly(): void {
  if (!isSyntheticEmulatorEnvironment()) {
    throw new HttpsError(
      "failed-precondition",
      "Synthetic account provisioning is available in the local emulator only.",
    );
  }
}

/**
 * Phase 5J gate split for ordinary (non-synthetic) account callables.
 *
 * - Emulator: allowed exactly as before (synthetic test accounts).
 * - Cloud: default-DENY. Ordinary provisioning/onboarding/dashboard/admin/
 *   CMS callables only run when the deployment explicitly enables cloud
 *   staging (`GYANICHACHA_CLOUD_STAGING_ENABLED=true`, set by the future
 *   Blaze deploy runbook — never from client input), the project is the
 *   allowlisted staging project, and the caller holds an active, verified,
 *   unexpired `stagingTesters/{uid}` membership re-read on every call.
 *   Nothing here is reachable from the client; Functions are not deployed
 *   on Spark, so this path is inert until the approved Blaze upgrade.
 * - `syntheticVerifyGuardian` never uses this gate: it stays
 *   emulator-only via `assertSyntheticEmulatorOnly`.
 */
export const CLOUD_STAGING_PROJECT_ID = "gyanichacha-913e9";

export function isCloudStagingEnabled(): boolean {
  return process.env.GYANICHACHA_CLOUD_STAGING_ENABLED === "true";
}

/**
 * Phase 5J.1: the trusted Next.js API backend (localhost dev:cloud) sets
 * `GYANICHACHA_SPARK_BACKEND=true` server-side only. It takes the same
 * staging-membership path as a future deployed staging backend — the flag
 * can never be set by a client, and membership is still re-read per call.
 */
export function isSparkNextBackend(): boolean {
  return process.env.GYANICHACHA_SPARK_BACKEND === "true";
}

export async function assertBackendAccountAccess(request: CallableRequest): Promise<void> {
  if (isSyntheticEmulatorEnvironment()) {
    return;
  }
  if (!isCloudStagingEnabled()) {
    throw new HttpsError(
      "failed-precondition",
      "Trusted backend provisioning is not deployed yet. This feature requires the owner-approved Blaze deployment.",
    );
  }
  const environmentOk =
    getFunctionsEnvironment() === "staging" || isSparkNextBackend();
  if (!environmentOk || getProjectId() !== CLOUD_STAGING_PROJECT_ID) {
    throw permissionDenied("Cloud staging access is not available for this project.");
  }
  const caller = requireAuthenticated(request);
  if (!caller.emailVerified) {
    throw new HttpsError(
      "failed-precondition",
      "A verified email address is required for this operation.",
    );
  }
  const snap = await db().doc(`stagingTesters/${caller.uid}`).get();
  const data = snap.exists ? (snap.data() as Record<string, unknown>) : null;
  if (!isActiveCloudStagingAccess(data, caller.uid, Date.now())) {
    throw permissionDenied(
      "This account is not an authorized cloud staging tester. Access requires active staging membership granted by the project owner.",
    );
  }
}

export function requireVerifiedEmail(request: CallableRequest): { uid: string } {
  const caller = requireAuthenticated(request);
  if (!caller.emailVerified) {
    throw new HttpsError(
      "failed-precondition",
      "A verified email address is required for this operation.",
    );
  }
  return { uid: caller.uid };
}

export interface UserDoc {
  uid?: string;
  displayName?: string | null;
  role?: string;
  accountKind?: string;
  accountStatus?: string;
  emailVerified?: boolean;
}

export async function loadUserDoc(uid: string): Promise<UserDoc | null> {
  const snap = await db().doc(`users/${uid}`).get();
  return snap.exists ? (snap.data() as UserDoc) : null;
}

export async function requireParentUser(uid: string): Promise<UserDoc> {
  const user = await loadUserDoc(uid);
  if (!user || user.role !== "parent" || user.accountStatus !== "active") {
    throw permissionDenied("A provisioned parent account is required for this operation.");
  }
  return user;
}

export async function writeAudit(
  tx: FirebaseFirestore.Transaction,
  entry: Record<string, unknown>,
): Promise<void> {
  const ref = db().collection("auditLogs").doc();
  tx.set(ref, {
    ...entry,
    createdAt: FieldValue.serverTimestamp(),
    schemaVersion: 1,
  });
}

function learnerIdFor(parentUid: string, idempotencyKey: string): string {
  const hash = createHash("sha256")
    .update(`learner:${parentUid}:${idempotencyKey}`)
    .digest("hex")
    .slice(0, 24);
  return `learner_${hash}`;
}

const provisionInputSchema = z
  .object({
    accountType: z.enum(["adult-learner", "parent"]),
    interfaceLanguage: z.enum(["en", "hi"]).optional(),
    // Phase 5J.5: the single signup adult-confirmation checkbox. Optional in
    // the schema only so already-provisioned accounts stay idempotent
    // (migration-safe); a NEW account creation requires literal `true`
    // (enforced in the transaction below against server state).
    adultConfirmed: z.literal(true).optional(),
  })
  .strict();

/**
 * Idempotent provisioning of the `users/{uid}` document. The requested type
 * is validated server-side; an existing document is returned unchanged and
 * can never be escalated by re-requesting a different type. Role claims are
 * set server-side only (student/parent), never admin/teacher/reviewer.
 */
export const requestAccountProvisioning = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await assertBackendAccountAccess(request);
    const { uid } = requireVerifiedEmail(request);
    const input = parseInput(provisionInputSchema, request.data);

    const authRecord = await getAuth(adminAppInstance()).getUser(uid);
    const role = input.accountType === "parent" ? "parent" : "student";
    const accountKind = input.accountType === "parent" ? "parent" : "adult-learner";

    const ref = db().doc(`users/${uid}`);
    const result = await db().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) {
        const existing = snap.data() as UserDoc;
        return {
          provisioned: false,
          alreadyProvisioned: true,
          role: existing.role ?? null,
          accountKind: existing.accountKind ?? null,
          accountStatus: existing.accountStatus ?? null,
        };
      }
      // New creations only (Phase 5J.5): a server-side adult confirmation is
      // required. Already-provisioned accounts never reach this branch, so
      // legacy accounts remain idempotent and are never escalated/converted.
      if (input.adultConfirmed !== true) {
        throw new HttpsError(
          "invalid-argument",
          "Adult confirmation is required to create an account.",
        );
      }
      tx.set(ref, {
        uid,
        email: authRecord.email ?? null,
        emailVerified: true,
        displayName: authRecord.displayName ?? null,
        photoURL: authRecord.photoURL ?? null,
        role,
        accountKind,
        adminScopes: [],
        accountStatus: "active",
        authProviders: authRecord.providerData.map((p) => p.providerId),
        preferredInterfaceLanguage: input.interfaceLanguage ?? "en",
        preferredContentLanguage: input.interfaceLanguage ?? "en",
        mfaEnabled: false,
        // Phase 5J.5 eligibility record (declaration only — not age proof).
        adultConfirmed: true,
        eligibility: {
          kind: "adult-self-declaration",
          accountPurpose: input.accountType,
          confirmedAt: FieldValue.serverTimestamp(),
        },
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        schemaVersion: 1,
      });
      await writeAudit(tx, {
        action: "account_provisioned",
        actorUid: uid,
        subjectUid: uid,
        accountKind,
        source: "requestAccountProvisioning",
      });
      return {
        provisioned: true,
        alreadyProvisioned: false,
        role,
        accountKind,
        accountStatus: "active",
      };
    });

    if (result.provisioned) {
      await getAuth(adminAppInstance()).setCustomUserClaims(uid, { role });
    } else if (
      result.alreadyProvisioned &&
      (result.role === "student" || result.role === "parent")
    ) {
      // Phase 5J.5 claim convergence: an idempotent hit re-asserts the
      // claim matching the STORED role (never the requested type), so a
      // stale/missing claim self-heals without any role conversion.
      await getAuth(adminAppInstance()).setCustomUserClaims(uid, { role: result.role });
    }
    return result;
  },
);

/** Provisioning status for the signed-in user (no profile data beyond role/status). */
export const getMyAccount = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = requireAuthenticated(request);
  if (!caller.emailVerified) {
    return { provisioned: false, reason: "email-not-verified" };
  }
  // Cloud Spark / unprovisioned staging: report the explicit awaiting state
  // instead of throwing, so the client resolver parks at the account hub.
  try {
    await assertBackendAccountAccess(request);
  } catch {
    return { provisioned: false, reason: "awaiting-backend-provisioning" };
  }
  const user = await loadUserDoc(caller.uid);
  if (!user) {
    return { provisioned: false, reason: "not-provisioned" };
  }
  return {
    provisioned: true,
    reason: null,
    role: user.role ?? null,
    accountKind: user.accountKind ?? null,
    accountStatus: user.accountStatus ?? null,
    emailVerified: caller.emailVerified,
  };
});

const createLearnerSchema = z
  .object({
    displayName: z.string().trim().min(1).max(60),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

/**
 * Create a guardian-managed learner profile in pending_verification.
 * The learner profile ID is independent of any Auth UID (the learner has no
 * Auth identity in this phase). Consent/link/profile are created atomically;
 * no access is granted by creation.
 */
export const createGuardianLearnerProfile = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await assertBackendAccountAccess(request);
    const { uid: parentUid } = requireVerifiedEmail(request);
    const input = parseInput(createLearnerSchema, request.data);
    await requireParentUser(parentUid);

    const learnerId = learnerIdFor(parentUid, input.idempotencyKey);
    const consentId = `consent_${learnerId}`;
    const linkId = `${parentUid}_${learnerId}`;
    const store = db();

    const result = await store.runTransaction(async (tx) => {
      const profileRef = store.doc(`studentProfiles/${learnerId}`);
      const existing = await tx.get(profileRef);
      if (existing.exists) {
        return { learnerId, created: false };
      }
      const consentRef = store.doc(`consents/${consentId}`);
      const linkRef = store.doc(`parentLinks/${linkId}`);
      tx.set(profileRef, {
        uid: learnerId,
        accountKind: "guardian-managed-learner",
        guardianUid: parentUid,
        status: "pending_consent",
        displayName: input.displayName,
        consentId,
        boardId: null,
        grade: null,
        academicYear: null,
        // Dev-phase marker only: no age is inferred or recorded.
        ageBand: "guardian_managed",
        interfaceLanguage: "en",
        contentLanguage: "en",
        leaderboardOptIn: false,
        publicProfileEnabled: false,
        xpTotal: 0,
        coinBalance: 0,
        level: 1,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        schemaVersion: 1,
      });
      tx.set(linkRef, {
        parentUid,
        studentUid: learnerId,
        status: "pending",
        relationship: "guardian",
        consentId,
        permissions: {
          viewProgress: false,
          manageSubscription: false,
          manageConsent: true,
          managePrivacy: false,
        },
        invitedBy: parentUid,
        invitedAt: FieldValue.serverTimestamp(),
        acceptedAt: null,
        revokedAt: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(consentRef, {
        subjectUid: learnerId,
        guardianUid: parentUid,
        consentType: "platform_use",
        policyVersion: CONSENT_NOTICE_VERSION,
        status: "pending_verification",
        verificationMethod: null,
        verificationReference: null,
        grantedAt: null,
        withdrawnAt: null,
        expiresAt: null,
        history: [
          {
            status: "pending_verification",
            at: new Date(),
            actorUid: parentUid,
            method: "none",
          },
        ],
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        schemaVersion: 1,
      });
      await writeAudit(tx, {
        action: "guardian_learner_created",
        actorUid: parentUid,
        subjectUid: learnerId,
        source: "createGuardianLearnerProfile",
      });
      return { learnerId, created: true };
    });

    return result;
  },
);

const learnerInputSchema = z.object({ learnerId: z.string().trim().min(1).max(200) }).strict();

interface ConsentDoc {
  status?: string;
  guardianUid?: string;
  expiresAt?: FirebaseFirestore.Timestamp | null;
  history?: unknown[];
}

async function transitionConsent(
  request: CallableRequest,
  action: string,
  apply: (current: ConsentStatus) => { to: ConsentStatus; method: string },
  options: { syntheticOnly?: boolean } = {},
): Promise<{ learnerId: string; consentStatus: string }> {
  // Phase 5J split: the synthetic verification fixture is emulator-only
  // forever; ordinary consent decisions use the default-deny backend gate
  // (they remain unreachable in cloud until the approved Blaze staging
  // deployment, and real guardian verification is still a launch blocker).
  if (options.syntheticOnly) {
    assertSyntheticEmulatorOnly();
  } else {
    await assertBackendAccountAccess(request);
  }
  const { uid: parentUid } = requireVerifiedEmail(request);
  const { learnerId } = parseInput(learnerInputSchema, request.data);
  await requireParentUser(parentUid);

  const store = db();
  const consentRef = store.doc(`consents/consent_${learnerId}`);
  const linkRef = store.doc(`parentLinks/${parentUid}_${learnerId}`);
  const profileRef = store.doc(`studentProfiles/${learnerId}`);

  return store.runTransaction(async (tx) => {
    const snaps = await tx.getAll(consentRef, linkRef);
    const consentSnap = snaps[0]!;
    const linkSnap = snaps[1]!;
    if (!consentSnap.exists || !linkSnap.exists) {
      throw permissionDenied("No guardian-managed learner found for this parent account.");
    }
    const consent = consentSnap.data() as ConsentDoc;
    if (consent.guardianUid !== parentUid) {
      throw permissionDenied("No guardian-managed learner found for this parent account.");
    }
    if (!isConsentStatus(consent.status)) {
      throw new HttpsError("internal", "Consent record is in an unknown state.");
    }
    const { to, method } = apply(consent.status);
    if (!canTransition(consent.status, to)) {
      throw new HttpsError(
        "failed-precondition",
        `Consent cannot move from ${consent.status} to ${to}.`,
      );
    }

    const now = FieldValue.serverTimestamp();
    const patch: Record<string, unknown> = {
      status: to,
      updatedAt: now,
      // Server-generated timestamp inside arrayUnion (transform-friendly value).
      history: FieldValue.arrayUnion({
        status: to,
        at: new Date(),
        actorUid: parentUid,
        method,
      }),
    };
    if (to === "pending_consent") {
      patch.verificationMethod = method;
      patch.verificationReference = `synthetic-emulator:${learnerId}`;
    }
    if (to === "granted") {
      patch.grantedAt = now;
      patch.expiresAt = new Date(Date.now() + CONSENT_VALIDITY_MS);
    }
    if (to === "withdrawn") {
      patch.withdrawnAt = now;
    }
    tx.update(consentRef, patch);

    if (to === "granted") {
      tx.update(linkRef, {
        status: "active",
        acceptedAt: now,
        updatedAt: now,
        permissions: {
          viewProgress: true,
          manageSubscription: false,
          manageConsent: true,
          managePrivacy: false,
        },
      });
      tx.update(profileRef, { status: "active", updatedAt: now });
    } else if (to === "withdrawn" || to === "declined") {
      tx.update(linkRef, { status: "revoked", revokedAt: now, updatedAt: now });
      tx.update(profileRef, { status: "suspended", updatedAt: now });
    } else {
      tx.update(linkRef, { updatedAt: now });
      tx.update(profileRef, { updatedAt: now });
    }

    await writeAudit(tx, {
      action,
      actorUid: parentUid,
      subjectUid: learnerId,
      consentFrom: consent.status,
      consentTo: to,
      source: action,
    });
    return { learnerId, consentStatus: to };
  });
}

/**
 * Emulator-only synthetic verification fixture. Simulates an external
 * guardian-verification step for state-machine testing. It is guarded to the
 * demo emulator on the backend, takes no client "verified" flag, and must
 * never be deployed or treated as real verification.
 */
export const syntheticVerifyGuardian = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) =>
    transitionConsent(
      request,
      "syntheticVerifyGuardian",
      (current) => {
        if (current !== "pending_verification") {
          throw new HttpsError(
            "failed-precondition",
            "Synthetic verification is only available from pending_verification.",
          );
        }
        return { to: "pending_consent", method: "synthetic_emulator_fixture" };
      },
      { syntheticOnly: true },
    ),
);

export const grantLearnerConsent = onCall({ enforceAppCheck: false, cors: true }, async (request) =>
  transitionConsent(request, "grantLearnerConsent", () => ({
    to: "granted",
    method: "guardian_grant_after_synthetic_verification",
  })),
);

export const declineLearnerConsent = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) =>
    transitionConsent(request, "declineLearnerConsent", () => ({
      to: "declined",
      method: "guardian_declined",
    })),
);

export const withdrawLearnerConsent = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) =>
    transitionConsent(request, "withdrawLearnerConsent", () => ({
      to: "withdrawn",
      method: "guardian_withdrawn",
    })),
);

/**
 * Server-authorized guardian dashboard read. Access is computed here (Admin
 * SDK bypasses rules): active link + granted + unexpired consent + active
 * profile. Unrelated learners are never enumerated â€” the query is scoped to
 * the caller's parentUid.
 */
export const getGuardianDashboard = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await assertBackendAccountAccess(request);
    const { uid: parentUid } = requireVerifiedEmail(request);
    await requireParentUser(parentUid);

    const store = db();
    const linksSnap = await store
      .collection("parentLinks")
      .where("parentUid", "==", parentUid)
      .get();

    const nowMs = Date.now();
    const learners = await Promise.all(
      linksSnap.docs.map(async (linkDoc) => {
        const link = linkDoc.data() as { studentUid?: string; status?: string; consentId?: string };
        const learnerId = link.studentUid ?? "";
        const [profileSnap, consentSnap] = await Promise.all([
          store.doc(`studentProfiles/${learnerId}`).get(),
          store.doc(`consents/consent_${learnerId}`).get(),
        ]);
        const profile = profileSnap.exists ? (profileSnap.data() as Record<string, unknown>) : {};
        const consent = consentSnap.exists ? (consentSnap.data() as ConsentDoc) : null;
        const consentExpiresAtMs =
          consent?.expiresAt && typeof consent.expiresAt.toMillis === "function"
            ? consent.expiresAt.toMillis()
            : null;
        const consentStatus = consent?.status ?? "unknown";
        return {
          learnerId,
          displayName: typeof profile.displayName === "string" ? profile.displayName : null,
          profileStatus: typeof profile.status === "string" ? profile.status : "unknown",
          linkStatus: link.status ?? "unknown",
          consentStatus: effectiveConsentStatus({
            consentStatus,
            consentExpiresAtMs,
            nowMs,
          }),
          consentExpiresAt: consent?.expiresAt?.toDate?.().toISOString() ?? null,
          effectiveAccess: computeEffectiveAccess({
            linkStatus: link.status ?? "",
            consentStatus,
            consentExpiresAtMs,
            profileStatus: typeof profile.status === "string" ? profile.status : "",
            nowMs,
          }),
        };
      }),
    );

    learners.sort((a, b) => a.learnerId.localeCompare(b.learnerId));
    return { role: "parent", synthetic: true, learners };
  },
);

