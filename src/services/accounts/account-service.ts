import { createCallable } from "@/lib/firebase/callable-transport";

/**
 * The transport force-refreshes the ID token before server calls so freshly
 * applied email verification (and provisioning role claims) are reflected
 * instead of a stale cached token (Phase 5J.1 `callable-transport.ts`).
 */

/**
 * Client wrappers for the provisioning/guardian callables (Phase 4B.3).
 * All reads/writes go through server functions (Admin SDK) — the client
 * never writes users/studentProfiles/parentLinks/consents directly and
 * cannot set roles, verification or consent evidence.
 */

export type AccountType = "adult-learner" | "parent";

export interface MyAccount {
  readonly provisioned: boolean;
  readonly reason?: string | null;
  readonly role?: string | null;
  readonly accountKind?: string | null;
  readonly accountStatus?: string | null;
  readonly emailVerified?: boolean;
}

export interface ProvisionResult {
  readonly provisioned: boolean;
  readonly alreadyProvisioned: boolean;
  readonly role: string | null;
  readonly accountKind: string | null;
  readonly accountStatus: string | null;
}

export interface GuardianLearner {
  readonly learnerId: string;
  readonly displayName: string | null;
  readonly profileStatus: string;
  readonly linkStatus: string;
  readonly consentStatus: string;
  readonly consentExpiresAt: string | null;
  readonly effectiveAccess: boolean;
}

export interface GuardianDashboard {
  readonly role: string;
  readonly synthetic: boolean;
  readonly learners: readonly GuardianLearner[];
}

async function callable<TArgs, TResult>(name: string) {
  return createCallable<TArgs, TResult>(name);
}

export async function requestProvisioning(
  accountType: AccountType,
  interfaceLanguage?: string,
  adultConfirmed?: boolean,
): Promise<ProvisionResult> {
  const fn = await callable<
    { accountType: AccountType; interfaceLanguage?: string; adultConfirmed?: true },
    ProvisionResult
  >("requestAccountProvisioning");
  const result = await fn({
    accountType,
    ...(interfaceLanguage ? { interfaceLanguage: interfaceLanguage as "en" | "hi" } : {}),
    ...(adultConfirmed ? { adultConfirmed: true as const } : {}),
  });
  return result.data;
}

/**
 * Phase 5J.5 signup-intent flags (sessionStorage only — navigation hints,
 * never authorization). The adult flag is set by the single signup checkbox
 * and consumed once by trusted auto-provisioning after email verification.
 * The contributor purpose flag (set from Become-a-contributor) suppresses
 * auto-provisioning so a contributor applicant's account is never converted
 * to student before approval can run (approval refuses provisioned roles).
 */
const ADULT_INTENT_KEY = "gyani.adultConfirmed";
const PURPOSE_KEY = "gyani.signupPurpose";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function markAdultSignupIntent(): void {
  storage()?.setItem(ADULT_INTENT_KEY, "1");
}

export function hasAdultSignupIntent(): boolean {
  return storage()?.getItem(ADULT_INTENT_KEY) === "1";
}

export function clearAdultSignupIntent(): void {
  storage()?.removeItem(ADULT_INTENT_KEY);
}

export function markContributorSignupIntent(): void {
  storage()?.setItem(PURPOSE_KEY, "contributor");
}

export function isContributorSignupIntent(): boolean {
  return storage()?.getItem(PURPOSE_KEY) === "contributor";
}

export function clearSignupIntents(): void {
  storage()?.removeItem(ADULT_INTENT_KEY);
  storage()?.removeItem(PURPOSE_KEY);
  // Legacy Phase 4B intent key: read once for migration tolerance, then drop.
  storage()?.removeItem("gyani.accountIntent");
}

export async function getMyAccount(): Promise<MyAccount> {
  const fn = await callable<Record<string, never>, MyAccount>("getMyAccount");
  return (await fn({})).data;
}

export async function getGuardianDashboard(): Promise<GuardianDashboard> {
  const fn = await callable<Record<string, never>, GuardianDashboard>("getGuardianDashboard");
  return (await fn({})).data;
}

export async function createGuardianLearner(
  displayName: string,
  idempotencyKey: string,
): Promise<{ learnerId: string; created: boolean }> {
  const fn = await callable<
    { displayName: string; idempotencyKey: string },
    { learnerId: string; created: boolean }
  >("createGuardianLearnerProfile");
  return (await fn({ displayName, idempotencyKey })).data;
}

export async function syntheticVerifyGuardian(
  learnerId: string,
): Promise<{ learnerId: string; consentStatus: string }> {
  const fn = await callable<{ learnerId: string }, { learnerId: string; consentStatus: string }>(
    "syntheticVerifyGuardian",
  );
  return (await fn({ learnerId })).data;
}

export async function grantLearnerConsent(
  learnerId: string,
): Promise<{ learnerId: string; consentStatus: string }> {
  const fn = await callable<{ learnerId: string }, { learnerId: string; consentStatus: string }>(
    "grantLearnerConsent",
  );
  return (await fn({ learnerId })).data;
}

export async function declineLearnerConsent(
  learnerId: string,
): Promise<{ learnerId: string; consentStatus: string }> {
  const fn = await callable<{ learnerId: string }, { learnerId: string; consentStatus: string }>(
    "declineLearnerConsent",
  );
  return (await fn({ learnerId })).data;
}

export async function withdrawLearnerConsent(
  learnerId: string,
): Promise<{ learnerId: string; consentStatus: string }> {
  const fn = await callable<{ learnerId: string }, { learnerId: string; consentStatus: string }>(
    "withdrawLearnerConsent",
  );
  return (await fn({ learnerId })).data;
}

/** Extract a stable callable error code (never raw server messages) for UI mapping. */
export function accountErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code: unknown }).code);
    return code.replace(/^functions\//, "");
  }
  return "unknown";
}
