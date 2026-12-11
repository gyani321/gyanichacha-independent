/**
 * Consent state machine (pure logic, unit-testable without the SDK).
 *
 * States: pending_verification → pending_consent → granted → withdrawn/expired,
 * with declined reachable from either pending state. Terminal states never
 * transition further in place; a renewed consent is a new record (later phase).
 */

export const CONSENT_STATUSES = [
  "pending_verification",
  "pending_consent",
  "granted",
  "declined",
  "withdrawn",
  "expired",
] as const;

export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

const TRANSITIONS: Record<ConsentStatus, readonly ConsentStatus[]> = {
  pending_verification: ["pending_consent", "declined"],
  pending_consent: ["granted", "declined"],
  granted: ["withdrawn", "expired"],
  declined: [],
  withdrawn: [],
  expired: [],
};

export function isConsentStatus(value: unknown): value is ConsentStatus {
  return typeof value === "string" && (CONSENT_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: ConsentStatus, to: ConsentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/**
 * Effective access requires ALL of: active guardian link, granted consent,
 * unexpired consent, and an active learner profile. Anything else denies.
 */
export function computeEffectiveAccess(input: {
  linkStatus: string;
  consentStatus: string;
  consentExpiresAtMs: number | null;
  profileStatus: string;
  nowMs: number;
}): boolean {
  if (input.linkStatus !== "active") return false;
  if (input.consentStatus !== "granted") return false;
  if (input.profileStatus !== "active") return false;
  if (input.consentExpiresAtMs !== null && input.consentExpiresAtMs <= input.nowMs) return false;
  return true;
}

/** Display status: a granted-but-past-expiry consent reads as expired. */
export function effectiveConsentStatus(input: {
  consentStatus: string;
  consentExpiresAtMs: number | null;
  nowMs: number;
}): string {
  if (
    input.consentStatus === "granted" &&
    input.consentExpiresAtMs !== null &&
    input.consentExpiresAtMs <= input.nowMs
  ) {
    return "expired";
  }
  return input.consentStatus;
}
