import { test, expect } from "vitest";
import {
  priceSchema,
  couponSchema,
  discount,
  periodEnd,
  forward,
  snapshot,
} from "../../functions/src/modules/billing/model";
import { localBilling, mockProvider } from "../../functions/src/modules/billing/provider";
import { isSparkAllowedCallable, PUBLIC_CALLABLES } from "@/server/backend-guard";

test("demo requires explicit isolation and both loopback hosts", () => {
  const demo = "demo-gyanichacha";
  const env = {
    TEST_NEXT_BACKEND: "true",
    BILLING_TEST_MODE: "isolated",
    NEXT_PUBLIC_APP_ENV: "development",
    NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
    FIREBASE_ADMIN_PROJECT_ID: demo,
    GCLOUD_PROJECT: demo,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: demo,
    FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
    FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  };
  expect(localBilling(env)).toBe(true);
  for (const flag of Object.keys(env))
    expect(localBilling({ ...env, [flag]: undefined })).toBe(false);
  for (const patch of [
    { RENDER: "true" },
    { NEXT_PUBLIC_APP_ENV: "staging" },
    { NEXT_PUBLIC_APP_ENV: "production" },
    { GCLOUD_PROJECT: "real" },
    { FIRESTORE_EMULATOR_HOST: "10.0.0.1:8080" },
  ])
    expect(localBilling({ ...env, ...patch })).toBe(false);
  expect(() => mockProvider()).toThrow();
  for (const name of ["studentBilling", "billingAdmin"]) {
    expect(isSparkAllowedCallable(name)).toBe(true);
    expect(PUBLIC_CALLABLES.has(name)).toBe(false);
  }
  for (const name of ["receiveNotification", "mockProvider", "reconcile"])
    expect(isSparkAllowedCallable(name)).toBe(false);
});
test("integer INR only and bounded coupon math", () => {
  const price = {
    interval: "annual",
    planVersion: 1,
    version: 0,
    active: false,
    currency: "INR",
    amount: 1234,
  };
  expect(priceSchema.parse(price)).toEqual(price);
  for (const patch of [{ amount: 0 }, { amount: 1.2 }, { currency: "USD" }, { interval: "weekly" }])
    expect(priceSchema.safeParse({ ...price, ...patch }).success).toBe(false);
  const c = couponSchema.parse({
    planId: "premium",
    code: "demo",
    value: 15,
    mode: "percent",
    starts: 1,
    ends: 3,
    version: 0,
    limit: 2,
    perAccount: 1,
    active: true,
  });
  expect(discount(1007, c, 1)).toBe(151);
  expect(discount(1007, { ...c, mode: "fixed" }, 2)).toBe(15);
  for (const time of [0, 3]) expect(() => discount(1007, c, time)).toThrow();
  for (const patch of [{ active: false }, { value: 100 }])
    expect(() => discount(1007, { ...c, ...patch }, 2)).toThrow();
  expect(() => discount(10, { ...c, mode: "fixed" }, 2)).toThrow();
  expect(couponSchema.safeParse({ ...c, perAccount: 3 }).success).toBe(false);
});
test("period boundaries clamp month ends and leap dates in UTC", () => {
  expect(periodEnd(Date.UTC(2028, 0, 31), "monthly")).toBe(Date.UTC(2028, 1, 29));
  expect(periodEnd(Date.UTC(2028, 1, 29), "annual")).toBe(Date.UTC(2029, 1, 28));
  expect(periodEnd(Date.UTC(2028, 0, 31), "quarterly")).toBe(Date.UTC(2028, 3, 30));
});
test("terminal states reject late or regressive events", () => {
  const paid = snapshot.parse({
    orderId: "a".repeat(64),
    providerId: "b".repeat(64),
    sequence: 3,
    amount: 700,
    currency: "INR",
    status: "paid",
    capturedAt: 1,
    refunded: 0,
  });
  expect(forward(paid, paid)).toBe(false);
  expect(forward(paid, { ...paid, status: "failed", sequence: 4, capturedAt: null })).toBe(false);
  expect(forward({ ...paid, status: "cancelled", sequence: 2, capturedAt: null }, paid)).toBe(
    false,
  );
  expect(forward(paid, { ...paid, status: "partially_refunded", sequence: 4, refunded: 100 })).toBe(
    true,
  );
  expect(snapshot.safeParse({ ...paid, status: "refunded", refunded: 300 }).success).toBe(false);
});
