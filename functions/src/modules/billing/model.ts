import { z } from "zod";
import { createHash } from "node:crypto";
import { failedPrecondition } from "../cms/shared";

export const intervals = z.enum(["monthly", "quarterly", "annual"]);
export const money = z.number().int().positive().max(2_000_000_000);
export const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,32}$/);
export const reference = z.string().regex(/^[a-f0-9]{64}$/);
export const version = z.number().int().nonnegative();
export const priceSchema = z
  .object({
    interval: intervals,
    planVersion: version,
    amount: money,
    currency: z.literal("INR"),
    active: z.boolean(),
    version,
  })
  .strict();
export const couponSchema = z
  .object({
    code,
    planId: z.literal("premium"),
    mode: z.enum(["fixed", "percent"]),
    value: money,
    starts: z.number().int().positive(),
    ends: z.number().int().positive().max(253402300799999),
    limit: money,
    perAccount: money,
    active: z.boolean(),
    version,
  })
  .strict()
  .refine(
    (c) => c.starts < c.ends && c.perAccount <= c.limit && (c.mode === "fixed" || c.value <= 100),
  );
export type Coupon = z.infer<typeof couponSchema>;
export type Price = z.infer<typeof priceSchema>;
export function discount(amount: number, c: Coupon, now: number) {
  if (!c.active || now < c.starts || now >= c.ends) throw failedPrecondition("Coupon unavailable.");
  const off = c.mode === "fixed" ? c.value : Math.floor((amount * c.value) / 100);
  if (off <= 0 || off >= amount)
    throw failedPrecondition("A positive payable balance is required.");
  return off;
}
export function key(...parts: (string | number | null)[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}
export function periodEnd(start: number, interval: Price["interval"]) {
  const date = new Date(start),
    day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + { monthly: 1, quarterly: 3, annual: 12 }[interval], 1);
  const last = new Date(date);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(day, last.getUTCDate()));
  return date.getTime();
}
export const states = z.enum([
  "created",
  "pending",
  "authorized",
  "paid",
  "failed",
  "expired",
  "cancelled",
  "refunded",
  "partially_refunded",
]);
export type State = z.infer<typeof states>;
export const open = (s: State) => ["created", "pending", "authorized"].includes(s);
export const captured = (s: State) => ["paid", "partially_refunded", "refunded"].includes(s);
export const snapshot = z
  .object({
    orderId: reference,
    providerId: reference,
    amount: money,
    currency: z.literal("INR"),
    sequence: version,
    status: states,
    refunded: z.number().int().nonnegative(),
    capturedAt: z.number().int().positive().nullable(),
  })
  .strict()
  .refine(
    (s) =>
      captured(s.status) === (s.capturedAt !== null) &&
      (s.status === "refunded"
        ? s.refunded === s.amount
        : s.status === "partially_refunded"
          ? s.refunded > 0 && s.refunded < s.amount
          : s.refunded === 0),
  );
export type Snapshot = z.infer<typeof snapshot>;
export type Order = Snapshot & {
  uid: string;
  planId: "premium";
  name: string;
  planVersion: number;
  priceVersion: number;
  interval: Price["interval"];
  curriculumId: string | null;
  coupon: string | null;
  discount: number;
  created: number;
  expires: number;
  previous: string | null;
  subscriptionId: string;
  periodStart: number | null;
  periodEnd: number | null;
  quote: string;
};
export function forward(previous: Snapshot, next: Snapshot) {
  if (next.sequence <= previous.sequence || next.refunded < previous.refunded) return false;
  if (previous.capturedAt !== null && previous.capturedAt !== next.capturedAt) return false;
  if (captured(previous.status)) return next.refunded > previous.refunded;
  if (!open(previous.status)) return false;
  if (open(next.status))
    return states.options.indexOf(next.status) > states.options.indexOf(previous.status);
  return true;
}
export function checked(order: Order, s: Snapshot) {
  if (
    s.orderId !== order.orderId ||
    s.providerId !== order.providerId ||
    s.currency !== order.currency ||
    s.amount !== order.amount ||
    (s.capturedAt !== null &&
      (s.capturedAt < order.created || s.capturedAt >= order.expires || s.capturedAt > Date.now()))
  )
    throw failedPrecondition("Provider verification mismatch.");
}
