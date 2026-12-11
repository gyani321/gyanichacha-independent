import { httpsCallable } from "firebase/functions";
import { getFirebaseAuth, getFirebaseFunctions } from "@/lib/firebase/client";

/**
 * Client wrapper for the personalized dashboard callable (Phase 4B.5).
 * The server returns a discriminated status; expected access states are
 * values, not exceptions. No dashboard data is ever read directly from
 * Firestore by the client.
 */

export type DashboardStatus =
  | "ok"
  | "unverified"
  | "not-provisioned"
  | "blocked-account"
  | "forbidden"
  | "learner-required"
  | "consent-required"
  | "onboarding-incomplete";

export interface DashboardSubject {
  readonly id: string;
  readonly status: "available" | "planned";
}

export interface PersonalizedDashboardData {
  readonly status: "ok";
  readonly profileId: string;
  readonly kind: "adult" | "guardian";
  readonly consentStatus: string | null;
  readonly displayName: string | null;
  readonly grade: number;
  readonly boardId: string;
  readonly streamId: string | null;
  readonly interfaceLanguage: string | null;
  readonly contentLanguages: readonly string[];
  readonly learningPreferences: readonly string[];
  readonly academicYear: string | null;
  readonly themeId: string;
  readonly curriculum: {
    readonly available: boolean;
    readonly subjects: readonly DashboardSubject[];
  };
  readonly economy: {
    readonly xpTotal: number;
    readonly coinBalance: number;
    readonly level: number;
  };
  readonly onboardingCompletedAt: string | null;
}

export type DashboardResult =
  | PersonalizedDashboardData
  | {
      readonly status: Exclude<DashboardStatus, "ok">;
      readonly consentStatus?: string | null;
      readonly profileId?: string;
      readonly kind?: string;
    };

export async function getPersonalizedDashboard(
  learnerId?: string,
): Promise<DashboardResult> {
  await getFirebaseAuth()
    .currentUser?.getIdToken(true)
    .catch(() => undefined);
  const fn = httpsCallable<{ learnerId?: string }, DashboardResult>(
    getFirebaseFunctions(),
    "getPersonalizedDashboard",
  );
  return (await fn(learnerId ? { learnerId } : {})).data;
}
