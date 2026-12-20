import {
  isStaffRole,
  resolveHome,
  sanitizeReturnPath,
  type HomeDecision,
} from "@/lib/auth/resolve-home";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import {
  clearAdultSignupIntent,
  getMyAccount,
  hasAdultSignupIntent,
  isContributorSignupIntent,
  requestProvisioning,
} from "./account-service";
import { getAdminContext } from "./admin-service";
import { getOnboardingState } from "./onboarding-service";

/**
 * Client-side post-authentication routing (Phase 5B.1C). Fetches the
 * authoritative account state from server callables and delegates the
 * decision to the pure resolver. Navigation only — every destination still
 * enforces server-side authorization. A failed account fetch is reported as
 * an error decision, never conflated with an unprovisioned account.
 */
export async function resolveSignedInDestination(
  intendedPath?: string | null,
): Promise<HomeDecision> {
  const intended = sanitizeReturnPath(intendedPath);

  // Phase 5J Spark path: without deployed Functions there is no trusted
  // provisioning to call. Skip the doomed request entirely and park the
  // verified Auth identity at the restricted cloud account hub.
  if (!getFirebaseCapabilities(getFirebaseEnvRecord()).functions) {
    return resolveHome({
      authStatus: "authenticated",
      account: { provisioned: false },
      backendAvailable: false,
      intendedPath: intended,
    });
  }

  let account: Awaited<ReturnType<typeof getMyAccount>>;
  try {
    account = await getMyAccount();
  } catch {
    return { type: "error", reason: "account-unavailable" };
  }

  // Phase 5J.5 automatic adult-student provisioning: only for a verified,
  // backend-reachable, not-yet-provisioned identity whose signup carried the
  // adult-confirmation intent, and never for contributor-purpose signups
  // (contributor approval refuses already-provisioned roles, so those
  // accounts must stay unprovisioned until approval). Server-side the call
  // is idempotent, type-locked and claim-converging; cloud users without
  // staging membership report `awaiting-backend-provisioning` above and
  // never reach this branch. Any failure falls through to /account.
  if (
    !account.provisioned &&
    account.reason === "not-provisioned" &&
    hasAdultSignupIntent() &&
    !isContributorSignupIntent()
  ) {
    try {
      await requestProvisioning("adult-learner", undefined, true);
      clearAdultSignupIntent();
      account = await getMyAccount();
    } catch {
      // Fall through with the unprovisioned account: /account shows the
      // recoverable setup panel instead of looping.
    }
  }

  let permissions: readonly string[] | undefined;
  let onboardingComplete: boolean | undefined;

  if (account.provisioned && isStaffRole(account.role)) {
    try {
      const context = await getAdminContext();
      permissions = context.permissions;
    } catch {
      // Role-based landing fallback; the admin shell still enforces access.
      permissions = undefined;
    }
  } else if (
    account.provisioned &&
    account.accountStatus === "active" &&
    account.role !== "contributor" &&
    account.accountKind !== "contributor" &&
    account.role !== "parent" &&
    account.accountKind !== "parent"
  ) {
    try {
      const state = await getOnboardingState();
      onboardingComplete = state.onboardingStatus === "complete";
    } catch {
      onboardingComplete = undefined;
    }
  }

  return resolveHome({
    authStatus: "authenticated",
    account: {
      provisioned: account.provisioned,
      role: account.role ?? null,
      accountKind: account.accountKind ?? null,
      accountStatus: account.accountStatus ?? null,
      reason: account.reason ?? null,
    },
    permissions,
    onboardingComplete,
    intendedPath: intended,
  });
}

/**
 * Destination path for a signed-in user, falling back to the account page
 * (which renders recoverable error/blocked states) when resolution fails.
 */
export async function signedInHomePath(intendedPath?: string | null): Promise<string> {
  const decision = await resolveSignedInDestination(intendedPath);
  return decision.type === "redirect" ? decision.path : "/account";
}

/**
 * Bounded variant for the login submit path (Phase 5B.1E evidence): on this
 * emulator, first-hit callable latency reaches 8–17s, which must not leave
 * the user staring at a spinner after successful authentication. If the
 * resolver does not answer within the budget, land on `/account` — the
 * role-aware hub whose CTAs reflect the same authoritative state;
 * authorization is still enforced by every destination's callables.
 */
export async function signedInHomePathBounded(
  intendedPath?: string | null,
  budgetMs = 4_000,
): Promise<string> {
  try {
    return await Promise.race([
      signedInHomePath(intendedPath),
      new Promise<string>((resolvePromise) =>
        setTimeout(() => resolvePromise("/account"), budgetMs),
      ),
    ]);
  } catch {
    return "/account";
  }
}
