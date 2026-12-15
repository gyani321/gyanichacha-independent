import { callBackend } from "@/lib/firebase/callable-transport";

/**
 * Client wrappers for academic onboarding callables (Phase 4B.4).
 * All reads/writes are server-authorized; the client never writes academic
 * fields directly and cannot set roles, XP, consent or entitlements.
 */

export interface AcademicDraft {
  readonly learningProgram?: string;
  readonly boardId?: string;
  readonly grade?: number;
  readonly streamId?: string | null;
  readonly interfaceLanguage?: string;
  readonly contentLanguages?: readonly string[];
  readonly learningPreferences?: readonly string[];
}

export interface AcademicProfile extends Required<Omit<AcademicDraft, "streamId">> {
  readonly streamId: string | null;
}

export interface OnboardingState {
  readonly exists: boolean;
  readonly profileId: string;
  readonly kind: "adult" | "guardian";
  readonly onboardingStatus: string;
  readonly academic: (AcademicDraft & Record<string, unknown>) | null;
  readonly completedAt?: string | null;
  readonly consentStatus?: string | null;
  readonly effectiveAccess?: boolean;
}

/** Phase 5J.5 Firestore catalogue projection (trusted bounded callable). */
export interface OnboardingCatalogue {
  readonly boards: readonly {
    readonly id: string;
    readonly code: string;
    readonly nameEn: string | null;
    readonly nameHi: string | null;
    readonly shortName: string | null;
  }[];
  readonly gradeConfigs: readonly {
    readonly id: string;
    readonly boardId: string;
    readonly grade: number;
    readonly streamIds: readonly string[];
  }[];
  readonly streams: readonly {
    readonly id: string;
    readonly code: string;
    readonly nameEn: string | null;
    readonly nameHi: string | null;
  }[];
}

async function call<TArgs, TResult>(name: string, args: TArgs): Promise<TResult> {
  return callBackend<TArgs, TResult>(name, args);
}

export async function getOnboardingCatalogue(): Promise<OnboardingCatalogue> {
  return call("getOnboardingCatalogue", {});
}

export async function getOnboardingState(learnerId?: string): Promise<OnboardingState> {
  return call("getOnboardingState", learnerId ? { learnerId } : {});
}

export async function saveOnboardingProgress(
  step: number,
  draft: AcademicDraft,
  learnerId?: string,
): Promise<{ saved: boolean; step: number; onboardingStatus: string }> {
  return call("saveOnboardingProgress", {
    ...(learnerId ? { learnerId } : {}),
    step,
    draft,
  });
}

export async function completeOnboarding(
  profile: AcademicProfile,
  learnerId?: string,
): Promise<{
  alreadyCompleted: boolean;
  completedAt: string | null;
  academic: AcademicProfile;
}> {
  return call("completeOnboarding", {
    ...(learnerId ? { learnerId } : {}),
    profile,
  });
}

export async function updateAcademicPreferences(
  patch: Partial<AcademicProfile>,
  learnerId?: string,
): Promise<{ updated: boolean; academic: AcademicProfile }> {
  return call("updateAcademicPreferences", {
    ...(learnerId ? { learnerId } : {}),
    ...patch,
  });
}
