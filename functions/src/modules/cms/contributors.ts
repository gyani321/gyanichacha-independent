import { FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { onCall, type CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import { db, loadUserDoc } from "../accounts/provisioning";
import { requireAuthenticated } from "../../middleware/auth";
import {
  alreadyExists,
  auditInTx,
  failedPrecondition,
  isoOf,
  isSuperAdmin,
  loadCmsCaller,
  notify,
} from "./shared";
import { canTransitionApplication } from "./workflow";

/**
 * Contributor applications & management (Phase 5I foundation, used from
 * 5C onward). Accounts are synthetic adult test accounts in the emulator
 * build. Approval converts ONLY unprovisioned verified accounts into the
 * `contributor` role (student/parent/staff identities are never overwritten
 * — mirroring the bootstrap safeguard). Scopes are enforced server-side on
 * every content operation; suspension flips `users.accountStatus`, which
 * every callable rechecks per request.
 */

const scopeSchema = z.object({
  boardId: z.string().trim().min(1).max(80),
  grade: z.number().int().min(1).max(12).nullable().optional(),
  subjectId: z.string().trim().min(1).max(120).nullable().optional(),
  curriculumId: z.string().trim().min(1).max(200).nullable().optional(),
});

const applicationInput = z.object({
  displayName: z.string().trim().min(1).max(120),
  biography: z.string().trim().min(10).max(2000),
  qualifications: z.string().trim().min(1).max(1000),
  experience: z.string().trim().max(1000).default(""),
  subjectsExpertise: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
  preferredBoards: z.array(z.string().trim().min(1).max(80)).min(1).max(10),
  preferredClasses: z.array(z.number().int().min(1).max(12)).min(1).max(12),
  contentLanguages: z.array(z.string().trim().min(2).max(8)).min(1).max(8),
  portfolioUrl: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || /^https?:\/\//i.test(value), "must be http(s) URL")
    .nullable()
    .optional(),
  acknowledgeGuidelines: z.literal(true),
  acknowledgeCopyright: z.literal(true),
  attestAdult: z.literal(true),
});

const reviewInput = z.object({
  uid: z.string().trim().min(1).max(200).regex(/^[^/]+$/),
  decision: z.enum(["approve", "reject", "request_info"]),
  reason: z.string().trim().max(1000).optional(),
  scopes: z.array(scopeSchema).max(20).optional(),
});

async function requireSuperAdmin(request: CallableRequest) {
  const caller = await loadCmsCaller(request);
  if (!isSuperAdmin(caller)) {
    throw permissionDenied("Only a super-admin may manage contributor applications.");
  }
  return caller;
}

function projectApplication(id: string, d: Record<string, unknown>) {
  return {
    id,
    uid: d.uid,
    email: d.email ?? null,
    displayName: d.displayName ?? null,
    biography: d.biography ?? null,
    qualifications: d.qualifications ?? null,
    experience: d.experience ?? null,
    subjectsExpertise: Array.isArray(d.subjectsExpertise) ? d.subjectsExpertise : [],
    preferredBoards: Array.isArray(d.preferredBoards) ? d.preferredBoards : [],
    preferredClasses: Array.isArray(d.preferredClasses) ? d.preferredClasses : [],
    contentLanguages: Array.isArray(d.contentLanguages) ? d.contentLanguages : [],
    portfolioUrl: d.portfolioUrl ?? null,
    status: d.status ?? null,
    reviewerNote: d.reviewerNote ?? null,
    scopes: Array.isArray(d.scopes) ? d.scopes : [],
    reviewedBy: d.reviewedBy ?? null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

export const submitContributorApplication = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    // Identity from the token; verification from the Auth record (below) so
    // a just-verified session with a stale email_verified claim still works.
    const { uid } = requireAuthenticated(request);
    const input = parseInput(applicationInput, request.data ?? {});
    const store = db();
    const authUser = await getAuth().getUser(uid).catch(() => null);
    if (!authUser || !authUser.emailVerified) {
      throw permissionDenied("Only verified accounts may apply to become contributors.");
    }
    const userDoc = await loadUserDoc(uid);
    const existingRole =
      userDoc && typeof (userDoc as Record<string, unknown>).role === "string"
        ? String((userDoc as Record<string, unknown>).role)
        : null;
    if (existingRole && ["super-admin", "admin", "editor", "reviewer"].includes(existingRole)) {
      throw failedPrecondition("Staff accounts do not apply through the contributor route.");
    }
    const ref = store.doc(`contributorApplications/${uid}`);
    const result = await store.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) {
        const status = String((snap.data() as Record<string, unknown>).status ?? "");
        if (["pending", "under_review", "approved"].includes(status)) {
          throw alreadyExists("An active contributor application already exists");
        }
      }
      const now = FieldValue.serverTimestamp();
      tx.set(ref, {
        uid,
        email: authUser.email,
        displayName: input.displayName,
        biography: input.biography,
        qualifications: input.qualifications,
        experience: input.experience,
        subjectsExpertise: input.subjectsExpertise,
        preferredBoards: input.preferredBoards,
        preferredClasses: input.preferredClasses,
        contentLanguages: input.contentLanguages,
        portfolioUrl: input.portfolioUrl ?? null,
        acknowledgements: {
          guidelines: true,
          copyright: true,
          adultAttestation: true,
        },
        status: "pending",
        reviewerNote: null,
        scopes: [],
        reviewedBy: null,
        createdAt: snap.exists ? (snap.data() as Record<string, unknown>).createdAt : now,
        updatedAt: now,
      });
      await auditInTx(tx, uid, "contributor_application_submitted", uid, `application:${uid}`);
      return { status: "pending" as const };
    });
    return result;
  },
);

export const getMyContributorApplication = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const { uid } = requireAuthenticated(request);
    const snap = await db().doc(`contributorApplications/${uid}`).get();
    if (!snap.exists) return { application: null };
    return { application: projectApplication(snap.id, snap.data() as Record<string, unknown>) };
  },
);

export const listContributorApplications = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await requireSuperAdmin(request);
    const input = parseInput(
      z.object({
        status: z.string().trim().max(40).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      request.data ?? {},
    );
    // Phase 5J.3: equality-only + in-memory sort (composite-index fix).
    let query: FirebaseFirestore.Query = db().collection("contributorApplications");
    if (input.status) query = query.where("status", "==", input.status);
    const snap = await query.limit(500).get();
    const sorted = [...snap.docs].sort((a, b) => {
      const ams = (a.data().createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      const bms = (b.data().createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      return bms - ams;
    });
    return {
      applications: sorted
        .slice(0, Math.min(input.limit ?? 20, 50))
        .map((d) => projectApplication(d.id, d.data() as Record<string, unknown>)),
    };
  },
);

export const reviewContributorApplication = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await requireSuperAdmin(request);
    const input = parseInput(reviewInput, request.data ?? {});
    const store = db();
    const appRef = store.doc(`contributorApplications/${input.uid}`);
    const snap = await appRef.get();
    if (!snap.exists) throw new HttpsError("not-found", "Application was not found.");
    const current = String((snap.data() as Record<string, unknown>).status ?? "pending");

    if (input.decision === "approve") {
      const scopes = input.scopes ?? [];
      if (scopes.length === 0) {
        throw failedPrecondition("Approval requires at least one curriculum scope.");
      }
      if (!canTransitionApplication(current as never, "approved")) {
        throw failedPrecondition(`Application in status ${current} cannot be approved.`);
      }
      const applicant = await loadUserDoc(input.uid);
      const applicantData = (applicant ?? {}) as Record<string, unknown>;
      const role = typeof applicantData.role === "string" ? applicantData.role : null;
      const provisioned = applicant !== null;
      if (
        provisioned &&
        role &&
        !["contributor"].includes(role)
      ) {
        throw failedPrecondition(
          "This account already has a provisioned role and cannot be converted to contributor. " +
            "Ask the applicant to use a separate account created for contributing.",
        );
      }
      await getAuth().setCustomUserClaims(input.uid, { role: "contributor" });
      await store.runTransaction(async (tx) => {
        tx.set(
          appRef,
          {
            status: "approved",
            scopes,
            reviewerNote: input.reason ?? null,
            reviewedBy: caller.uid,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
        tx.set(store.doc(`contributorProfiles/${input.uid}`), {
          uid: input.uid,
          status: "approved",
          scopes,
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(
          store.doc(`users/${input.uid}`),
          {
            role: "contributor",
            accountKind: "contributor",
            accountStatus: "active",
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
        await auditInTx(
          tx,
          caller.uid,
          "contributor_application_approved",
          input.uid,
          `application:${input.uid}`,
        );
        await notify(
          tx,
          input.uid,
          "contributor_application_approved",
          "Contributor application approved",
          "Your contributor application was approved. You can now use the contributor studio.",
          input.uid,
        );
      });
      return { status: "approved" };
    }

    const target =
      input.decision === "reject" ? "rejected" : "under_review";
    if (!canTransitionApplication(current as never, target as never)) {
      throw failedPrecondition(`Application in status ${current} cannot move to ${target}.`);
    }
    await store.runTransaction(async (tx) => {
      tx.set(
        appRef,
        {
          status: target,
          reviewerNote: input.reason ?? null,
          reviewedBy: caller.uid,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
      await auditInTx(
        tx,
        caller.uid,
        `contributor_application_${target}`,
        input.uid,
        `application:${input.uid}`,
      );
      await notify(
        tx,
        input.uid,
        `contributor_application_${target}`,
        target === "rejected" ? "Contributor application rejected" : "Contributor application under review",
        input.reason ?? "Your application status changed. Open your application page for details.",
        input.uid,
      );
    });
    return { status: target };
  },
);

export const setContributorScopes = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await requireSuperAdmin(request);
    const input = parseInput(
      z.object({
        uid: z.string().trim().min(1).max(200).regex(/^[^/]+$/),
        scopes: z.array(scopeSchema).min(1).max(20),
      }),
      request.data ?? {},
    );
    const store = db();
    await store.runTransaction(async (tx) => {
      const profileRef = store.doc(`contributorProfiles/${input.uid}`);
      const snap = await tx.get(profileRef);
      if (!snap.exists) throw new HttpsError("not-found", "Contributor profile was not found.");
      tx.set(
        profileRef,
        { scopes: input.scopes, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
      tx.set(
        store.doc(`contributorApplications/${input.uid}`),
        { scopes: input.scopes, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
      await auditInTx(tx, caller.uid, "contributor_scopes_updated", input.uid, `application:${input.uid}`);
    });
    return { updated: true };
  },
);

export const setContributorStatus = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await requireSuperAdmin(request);
    const input = parseInput(
      z.object({
        uid: z.string().trim().min(1).max(200).regex(/^[^/]+$/),
        status: z.enum(["suspended", "approved"]),
        reason: z.string().trim().max(1000).optional(),
      }),
      request.data ?? {},
    );
    const store = db();
    const targetAppStatus = input.status === "suspended" ? "suspended" : "approved";
    await store.runTransaction(async (tx) => {
      const profileRef = store.doc(`contributorProfiles/${input.uid}`);
      const snap = await tx.get(profileRef);
      if (!snap.exists) throw new HttpsError("not-found", "Contributor profile was not found.");
      tx.set(
        profileRef,
        { status: input.status, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
      tx.set(
        store.doc(`contributorApplications/${input.uid}`),
        {
          status: targetAppStatus,
          reviewerNote: input.reason ?? null,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
      tx.set(
        store.doc(`users/${input.uid}`),
        {
          accountStatus: input.status === "suspended" ? "suspended" : "active",
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
      await auditInTx(
        tx,
        caller.uid,
        `contributor_${input.status}`,
        input.uid,
        `application:${input.uid}`,
      );
      await notify(
        tx,
        input.uid,
        `contributor_${input.status}`,
        input.status === "suspended" ? "Contributor access suspended" : "Contributor access reactivated",
        input.reason ?? "Your contributor access status changed.",
        input.uid,
      );
    });
    return { status: targetAppStatus };
  },
);

export const getContributorProfile = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const input = parseInput(
      z.object({ uid: z.string().trim().min(1).max(200).regex(/^[^/]+$/).optional() }),
      request.data ?? {},
    );
    const targetUid = input.uid ?? caller.uid;
    if (targetUid !== caller.uid && !isSuperAdmin(caller)) {
      throw permissionDenied("Contributors may only view their own profile.");
    }
    const snap = await db().doc(`contributorProfiles/${targetUid}`).get();
    if (!snap.exists) return { profile: null };
    const d = snap.data() as Record<string, unknown>;
    return {
      profile: {
        uid: targetUid,
        directPublishing:d.directPublishing===true,
        status: d.status ?? null,
        scopes: Array.isArray(d.scopes) ? d.scopes : [],
        updatedAt: isoOf(d.updatedAt),
      },
    };
  },
);
