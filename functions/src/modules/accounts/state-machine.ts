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

/**
 * Cloud staging tester membership (Phase 5J, pure predicate).
 *
 * A `stagingTesters/{uid}` document authorizes NOTHING by itself in the
 * client; when Functions are eventually deployed to Spark→Blaze staging, the
 * backend re-reads this document on every call and requires ALL of: matching
 * UID, status "active", verified email recorded server-side, and an
 * unexpired `expiresAt` (Firestore Timestamp-like, Date, epoch ms, or ISO
 * string). Suspension = flip status; revocation = delete/expire. Default is
 * deny: missing/malformed documents never pass.
 */
export interface CloudStagingAccessDoc {
  readonly uid?: unknown;
  readonly status?: unknown;
  readonly emailVerified?: unknown;
  readonly expiresAt?: unknown;
}

function expiresAtMs(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === "object") {
    const candidate = value as { toMillis?: unknown; toDate?: unknown; seconds?: unknown };
    if (typeof candidate.toMillis === "function") {
      const ms = (candidate.toMillis as () => unknown)();
      return typeof ms === "number" ? ms : null;
    }
    if (typeof candidate.toDate === "function") {
      const date = (candidate.toDate as () => unknown)();
      return date instanceof Date ? date.getTime() : null;
    }
    if (typeof candidate.seconds === "number") return candidate.seconds * 1000;
  }
  return null;
}

export function isActiveCloudStagingAccess(
  doc: CloudStagingAccessDoc | null | undefined,
  uid: string,
  nowMs: number,
): boolean {
  if (!doc || doc.uid !== uid) return false;
  if (doc.status !== "active") return false;
  if (doc.emailVerified !== true) return false;
  const expires = expiresAtMs(doc.expiresAt);
  return expires !== null && expires > nowMs;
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
