import { expect, test } from "vitest";
import {
  initialPlans,
  membershipState,
  planSchema,
  policyOf,
  policySchema,
  restricted,
} from "../../functions/src/modules/learning/access";
import { isSparkAllowedCallable, PUBLIC_CALLABLES } from "@/server/backend-guard";

test("membership operations require authentication", () => {
  for (const name of ["membershipAdmin", "configureMembership", "getMembership"]) {
    expect(isSparkAllowedCallable(name)).toBe(true);
    expect(PUBLIC_CALLABLES.has(name)).toBe(false);
  }
});
test("legacy publications are free, malformed policies fail closed", () => {
  expect(restricted(policyOf(undefined))).toBe(false);
  expect(() => policyOf(null)).toThrow();
  const methods = { premium: true, coins: 10, badgeId: "first-quiz" };
  expect(restricted(policyOf(methods))).toBe(true);
  for (const invalid of [{ coins: 0 }, { coins: 1.5 }, { badgeId: "fake" }, { active: true }])
    expect(policySchema.safeParse({ ...methods, ...invalid }).success).toBe(false);
});
test("draft premium has no price, free cannot be disabled or charged", () => {
  expect(initialPlans.premium.status).toBe("draft");
  expect(initialPlans.premium.priceMinor).toBeNull();
  for (const interval of ["monthly", "quarterly", "annual"])
    expect(planSchema.safeParse({ ...initialPlans.premium, interval }).success).toBe(true);
  expect(planSchema.safeParse({ ...initialPlans.free, status: "inactive" }).success).toBe(false);
  expect(
    planSchema.safeParse({
      ...initialPlans.free,
      priceMinor: 1,
      currency: "INR",
      interval: "monthly",
    }).success,
  ).toBe(false);
  expect(planSchema.safeParse({ ...initialPlans.premium, priceMinor: 1 }).success).toBe(false);
});
test("membership checks exact end boundary, identity, authority and terminal states", () => {
  const time = (n: number) => ({ toDate: () => new Date(n) });
  const m = {
    status: "active",
    profileId: "a",
    planId: "premium",
    source: "client",
    startsAt: time(1),
    expiresAt: time(10),
  };
  expect(membershipState(m, "a", 10)).toBe("expired");
  expect(membershipState(m, "a", 5)).toBe("inactive");
  expect(membershipState(m, "b", 10)).toBe("inactive");
  expect(membershipState({ ...m, status: "cancelled" }, "a", 5)).toBe("cancelled");
  expect(membershipState({ ...m, revokedAt: time(3) }, "a", 5)).toBe("revoked");
  expect(membershipState({ ...m, source: "simulation" }, "a", 0)).toBe("inactive");
});
