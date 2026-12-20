import { localBilling } from "../billing/provider";
import { z } from "zod";
import { db } from "../accounts/provisioning";
import { permissionDenied } from "../../utils/errors";
import { isSyntheticEmulatorEnvironment } from "../../config/env";
import { isoOf } from "../cms/shared";
import type { ResolvedLearner } from "./learning";
import { BADGE_DEFINITIONS } from "./gamification-config";

type Doc = Record<string, unknown>;
export const identifier = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^/]+$/);
const label = z.string().trim().min(1).max(160);
export const planSchema = z
  .object({
    id: z.enum(["free", "premium"]),
    name: label,
    descriptionEn: label,
    descriptionHi: label,
    capabilitiesEn: label,
    capabilitiesHi: label,
    status: z.enum(["active", "draft", "inactive"]),
    curriculumId: identifier.nullable(),
    interval: z.enum(["monthly", "quarterly", "annual"]).nullable(),
    priceMinor: z.number().int().positive().nullable(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullable(),
    version: z.number().int().nonnegative(),
  })
  .strict()
  .refine(
    (p) =>
      p.id !== "free" || (p.status === "active" && !p.curriculumId && !p.priceMinor && !p.interval),
  )
  .refine(
    (p) =>
      (p.priceMinor === null) === (p.currency === null) && (!p.priceMinor || p.interval !== null),
  );
const defaults = {
  version: 0,
  priceMinor: null,
  currency: null,
  interval: null,
  curriculumId: null,
};
export const initialPlans = {
  free: {
    ...defaults,
    id: "free",
    name: "Free",
    status: "active",
    descriptionEn: "Learn at your own pace.",
    descriptionHi: "अपनी गति से सीखें।",
    capabilitiesEn: "Free lessons, practice, progress and earned rewards",
    capabilitiesHi: "निःशुल्क पाठ, अभ्यास, प्रगति और अर्जित पुरस्कार",
  },
  premium: {
    ...defaults,
    id: "premium",
    name: "Premium",
    status: "draft",
    descriptionEn: "Additional resources in your curriculum.",
    descriptionHi: "आपके पाठ्यक्रम की अतिरिक्त सामग्री।",
    capabilitiesEn: "Selected lessons and additional practice",
    capabilitiesHi: "चुनिंदा पाठ और अतिरिक्त अभ्यास",
  },
} as const;
export const policySchema = z
  .object({
    premium: z.boolean(),
    coins: z.number().int().positive().max(1000000).nullable(),
    badgeId: identifier.refine((id) => BADGE_DEFINITIONS.some((b) => b.id === id)).nullable(),
  })
  .strict();
export type Policy = z.infer<typeof policySchema>;
export const freePolicy: Policy = { premium: false, coins: null, badgeId: null };
export function restricted(p: Policy) {
  return !!(p.premium || p.coins || p.badgeId);
}
export function policyOf(raw: unknown) {
  return raw === undefined ? freePolicy : policySchema.parse(raw);
}

function valid(record: Doc, profileId: string) {
  const end = isoOf(record.expiresAt);
  return (
    record.profileId === profileId &&
    !record.revokedAt &&
    (record.status === undefined || record.status === "active") &&
    (record.expiresAt == null || (end !== null && Date.parse(end) > Date.now()))
  );
}
export function membershipState(m: Doc | undefined, profileId: string, now = Date.now()) {
  if (!m || m.profileId !== profileId || m.planId !== "premium") return "inactive";
  if (m.revokedAt || m.status === "revoked") return "revoked";
  if (m.status === "cancelled" || m.status === "expired") return m.status;
  const from = isoOf(m.startsAt),
    to = isoOf(m.expiresAt);
  if (m.status !== "active" || !from || !to || Date.parse(from) > now) return "inactive";
  if (Date.parse(to) <= now) return "expired";
  if (
    (m.source !== "simulation" && !(m.source === "mock-billing" && localBilling())) ||
    !isSyntheticEmulatorEnvironment() ||
    !/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? "")
  )
    return "inactive";
  return "active";
}
// An individual assessment may narrow a curriculum to one stream.
export function academicMatch(
  learner: ResolvedLearner,
  subjectIds: readonly string[],
  subjectId: unknown,
  streamId: unknown,
) {
  return (
    (streamId == null || streamId === learner.streamId) &&
    (subjectId == null ||
      !subjectIds.length ||
      (typeof subjectId === "string" && subjectIds.includes(subjectId)))
  );
}

export type Target = {
  contentId: string;
  curriculumId: string;
  accessPolicy?: unknown;
  bonusOnly?: boolean;
  assessment?: boolean;
};
export function rewardKey(t: Target) {
  return (t.assessment ? "assessment:" : "resource:") + t.contentId;
}

// One cache per authenticated request or transaction retry.
export function accessFor(learner: ResolvedLearner, tx?: FirebaseFirestore.Transaction) {
  const cache = new Map<string, Promise<Doc | undefined>>();
  function read(path: string) {
    const ref = db().doc(path);
    if (!cache.has(path))
      cache.set(
        path,
        (tx ? tx.get(ref) : ref.get()).then((s) => s.data()),
      );
    return cache.get(path)!;
  }
  const profile = learner.profileId;
  async function membership() {
    const m = await read("memberships/" + profile);
    const plan = (await read("membershipPlans/premium")) ?? initialPlans.premium;
    const status = membershipState(m, profile);
    return { status, expiresAt: isoOf(m?.expiresAt), curriculumId: m?.curriculumId ?? null, plan };
  }
  async function owns(id: string, curriculumId?: string) {
    const e = await read("entitlements/" + profile + "_" + id);
    return (
      !!e &&
      valid(e, profile) &&
      e.rewardId === id &&
      (!curriculumId || e.curriculumId === curriculumId)
    );
  }
  async function allows(t: Target) {
    const policy = policyOf(t.accessPolicy);
    if (t.bonusOnly && !(await owns("bonus-practice-set"))) return false;
    if (!restricted(policy)) return true;
    if (await owns(rewardKey(t), t.curriculumId)) return true;
    if (policy.badgeId) {
      const badge = await read("achievements/" + profile + "_" + policy.badgeId);
      if (
        badge &&
        valid(badge, profile) &&
        badge.badgeId === policy.badgeId &&
        isoOf(badge.earnedAt)
      )
        return true;
    }
    if (policy.premium) {
      const m = await membership();
      return (
        m.status === "active" &&
        m.plan.status === "active" &&
        [m.curriculumId, m.plan.curriculumId].every(
          (scope) => scope == null || scope === t.curriculumId,
        )
      );
    }
    return false;
  }
  async function requireAccess(t: Target) {
    if (!(await allows(t)))
      throw permissionDenied("This resource is locked. See membership for access options.");
  }
  return { allows, requireAccess, membership, owns };
}
