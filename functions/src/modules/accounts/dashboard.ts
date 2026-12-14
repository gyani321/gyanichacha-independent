import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { requireAuthenticated } from "../../middleware/auth";
import {
  assertBackendAccountAccess,
  db,
  loadUserDoc,
} from "./provisioning";
import {
  computeEffectiveAccess,
  effectiveConsentStatus,
} from "./state-machine";
import { getCurriculumAvailability, themeIdForGrade } from "./academic-config";

/**
 * Personalized dashboard read (Phase 4B.5, emulator-only).
 *
 * Authorization is decided entirely server-side and returned as a
 * discriminated status (expected states do not throw):
 *   unverified | not-provisioned | blocked-account | forbidden |
 *   learner-required | consent-required | onboarding-incomplete | ok
 * Only the fields the dashboard renders are returned. No fake activity,
 * scores or progress are synthesized: economy fields come from the stored
 * profile (zeroed until real activity exists in later phases).
 */

const inputSchema = z.object({
  learnerId: z.string().trim().min(1).max(200).optional(),
}).strict();

export const getPersonalizedDashboard = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await assertBackendAccountAccess(request);
    const caller = requireAuthenticated(request);
    if (!caller.emailVerified) {
      return { status: "unverified" as const };
    }
    const input = parseInput(inputSchema, request.data ?? {});
    const user = await loadUserDoc(caller.uid);
    if (!user) {
      return { status: "not-provisioned" as const };
    }
    if (user.accountStatus !== "active") {
      return { status: "blocked-account" as const };
    }

    const store = db();
    let profileId: string;
    let kind: "adult" | "guardian";
    let consentStatus: string | null = null;

    if (user.role === "parent") {
      kind = "guardian";
      if (!input.learnerId) {
        return { status: "learner-required" as const };
      }
      profileId = input.learnerId;
      const learnerId = input.learnerId;
      const access = await store.runTransaction(async (tx) => {
        const snaps = await tx.getAll(
          store.doc(`parentLinks/${caller.uid}_${learnerId}`),
          store.doc(`consents/consent_${learnerId}`),
          store.doc(`studentProfiles/${learnerId}`),
        );
        const linkSnap = snaps[0]!;
        const consentSnap = snaps[1]!;
        const profileSnap = snaps[2]!;
        if (!linkSnap.exists || !consentSnap.exists || !profileSnap.exists) {
          return { kind: "forbidden" as const };
        }
        const link = linkSnap.data() as { status?: string };
        const consent = consentSnap.data() as {
          status?: string;
          expiresAt?: FirebaseFirestore.Timestamp | null;
        };
        const profile = profileSnap.data() as { status?: string };
        const expiresAtMs =
          consent.expiresAt && typeof consent.expiresAt.toMillis === "function"
            ? consent.expiresAt.toMillis()
            : null;
        const effective = computeEffectiveAccess({
          linkStatus: link.status ?? "",
          consentStatus: consent.status ?? "",
          consentExpiresAtMs: expiresAtMs,
          profileStatus: profile.status ?? "",
          nowMs: Date.now(),
        });
        return {
          kind: effective ? ("ok" as const) : ("consent-required" as const),
          consentStatus: effectiveConsentStatus({
            consentStatus: consent.status ?? "",
            consentExpiresAtMs: expiresAtMs,
            nowMs: Date.now(),
          }),
        };
      });
      if (access.kind === "forbidden") {
        return { status: "forbidden" as const };
      }
      if (access.kind === "consent-required") {
        return { status: "consent-required" as const, consentStatus: access.consentStatus };
      }
      consentStatus = access.consentStatus;
    } else if (user.role === "student") {
      kind = "adult";
      if (input.learnerId && input.learnerId !== caller.uid) {
        return { status: "forbidden" as const };
      }
      profileId = caller.uid;
    } else {
      return { status: "forbidden" as const };
    }

    const snap = await store.doc(`studentProfiles/${profileId}`).get();
    if (!snap.exists) {
      return { status: "onboarding-incomplete" as const, profileId, kind };
    }
    const data = snap.data() as Record<string, unknown>;
    const onboarding = (data.onboarding ?? {}) as Record<string, unknown>;
    if (onboarding.status !== "complete") {
      return { status: "onboarding-incomplete" as const, profileId, kind };
    }

    const grade = typeof data.grade === "number" ? data.grade : 6;
    const boardId = typeof data.boardId === "string" ? data.boardId : "cbse";
    const completedAt =
      onboarding.completedAt &&
      typeof (onboarding.completedAt as { toDate?: unknown }).toDate === "function"
        ? (onboarding.completedAt as { toDate: () => Date }).toDate().toISOString()
        : null;

    return {
      status: "ok" as const,
      profileId,
      kind,
      consentStatus,
      displayName: typeof data.displayName === "string" ? data.displayName : null,
      grade,
      boardId,
      streamId: typeof data.streamId === "string" ? data.streamId : null,
      interfaceLanguage:
        typeof data.interfaceLanguage === "string" ? data.interfaceLanguage : null,
      contentLanguages: Array.isArray(data.preferredContentLanguages)
        ? (data.preferredContentLanguages as string[])
        : [],
      learningPreferences: Array.isArray(data.learningPreferences)
        ? (data.learningPreferences as string[])
        : [],
      academicYear: typeof data.academicYear === "string" ? data.academicYear : null,
      themeId: themeIdForGrade(grade),
      curriculum: getCurriculumAvailability(boardId, grade),
      economy: {
        xpTotal: typeof data.xpTotal === "number" ? data.xpTotal : 0,
        coinBalance: typeof data.coinBalance === "number" ? data.coinBalance : 0,
        level: typeof data.level === "number" ? data.level : 1,
      },
      onboardingCompletedAt: completedAt,
    };
  },
);
