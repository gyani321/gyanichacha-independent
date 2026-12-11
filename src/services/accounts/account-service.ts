import { httpsCallable } from "firebase/functions";
import { getFirebaseAuth, getFirebaseFunctions } from "@/lib/firebase/client";

/**
 * Force-refresh the ID token before server calls so freshly applied email
 * verification (and provisioning role claims) are reflected in token
 * claims instead of a stale cached token.
 */
async function refreshIdToken(): Promise<void> {
  await getFirebaseAuth()
    .currentUser?.getIdToken(true)
    .catch(() => undefined);
}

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
  await refreshIdToken();
  return httpsCallable<TArgs, TResult>(getFirebaseFunctions(), name);
}

export async function requestProvisioning(
  accountType: AccountType,
  interfaceLanguage?: string,
): Promise<ProvisionResult> {
  const fn = await callable<
    { accountType: AccountType; interfaceLanguage?: string },
    ProvisionResult
  >("requestAccountProvisioning");
  const result = await fn({
    accountType,
    ...(interfaceLanguage ? { interfaceLanguage: interfaceLanguage as "en" | "hi" } : {}),
  });
  return result.data;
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
