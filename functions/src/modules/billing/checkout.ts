import { FieldValue } from "firebase-admin/firestore";
import { db } from "../accounts/provisioning";
import { failedPrecondition } from "../cms/shared";
import { loadEligibleCurricula, type ResolvedLearner } from "../learning/learning";
import { planSchema } from "../learning/access";
import { audit, counters, reconcile } from "./settlement";
import { mockProvider, requireLocal } from "./provider";
import { couponSchema, discount, key, priceSchema, type Order, type Price } from "./model";

type Selection = { interval: Price["interval"]; coupon?: string };
type Confirmation = Selection & { quote: string; requestId: string };
export async function checkout(
  learner: ResolvedLearner,
  input: Selection | Confirmation,
  confirm: boolean,
) {
  requireLocal();
  const store = db(),
    uid = learner.uid;
  const slot = store.doc("billingSessions/" + uid);
  const active = await slot.get();
  if (active.exists) {
    const existing = await store.doc("paymentOrders/" + active.get("orderId")).get();
    if (existing.get("expires") <= Date.now()) await reconcile(existing.id);
  }
  // A bounded sweep also releases reservations abandoned by other payers.
  if (input.coupon) {
    const stale = await store
      .collection("checkoutSessions")
      .where("coupon", "==", input.coupon)
      .where("status", "in", ["created", "pending", "authorized"])
      .limit(10)
      .get();
    for (const session of stale.docs)
      if (session.get("expires") <= Date.now()) await reconcile(session.id);
  }
  const { curricula } = await loadEligibleCurricula(learner);
  const result = await store.runTransaction(async (tx) => {
    const now = Date.now();
    const orderId = "requestId" in input ? key(uid, input.requestId) : null;
    if (orderId && "quote" in input) {
      const old = await tx.get(store.doc("paymentOrders/" + orderId));
      if (old.exists) {
        if (
          old.get("uid") !== uid ||
          old.get("quote") !== input.quote ||
          old.get("interval") !== input.interval ||
          old.get("coupon") !== (input.coupon ?? null)
        )
          throw failedPrecondition("Request already used.");
        return { orderId };
      }
    }
    const [planDoc, priceDoc, member, pending, user] = await tx.getAll(
      store.doc("membershipPlans/premium"),
      store.doc("billingPrices/" + input.interval),
      store.doc("memberships/" + uid),
      slot,
      store.doc("users/" + uid),
    );
    const plan = planSchema.safeParse(planDoc?.data()),
      price = priceSchema.safeParse(priceDoc?.data());
    if (
      !plan.success ||
      !price.success ||
      plan.data.id !== "premium" ||
      plan.data.status !== "active" ||
      !price.data.active ||
      price.data.interval !== input.interval ||
      price.data.planVersion !== plan.data.version ||
      (plan.data.curriculumId && !curricula.some((c) => c.id === plan.data.curriculumId)) ||
      user?.get("accountStatus") !== "active" ||
      user.get("adultConfirmed") !== true ||
      user.get("accountKind") !== "adult-learner"
    )
      throw failedPrecondition("Plan unavailable.");
    if (pending?.exists) throw failedPrecondition("A checkout is already pending.");
    const previousEnd = member?.get("expiresAt")?.toMillis() ?? 0;
    const renewal = member?.get("status") === "active" && previousEnd > now;
    if (
      renewal &&
      (member?.get("source") !== "mock-billing" ||
        member.get("cancelAtEnd") ||
        member.get("revokedAt") ||
        member.get("curriculumId") !== plan.data.curriculumId)
    )
      throw failedPrecondition("Cannot renew this membership.");
    const previous = renewal ? String(member?.get("orderId")) : null;
    let off = 0,
      couponVersion = 0;
    const refs = input.coupon ? counters(input.coupon, uid) : [];
    if (input.coupon) {
      const parsed = couponSchema.safeParse(
        (await tx.get(store.doc("billingCoupons/" + input.coupon))).data(),
      );
      if (!parsed.success) throw failedPrecondition("Coupon unavailable.");
      const coupon = parsed.data;
      off = discount(price.data.amount, coupon, now);
      couponVersion = coupon.version;
      const used = await tx.getAll(...refs);
      for (const [index, entry] of used.entries()) {
        if (
          (entry.get("used") ?? 0) + (entry.get("reserved") ?? 0) >=
          (index === 0 ? coupon.limit : coupon.perAccount)
        )
          throw failedPrecondition("Coupon limit reached.");
      }
    }
    const amount = price.data.amount - off;
    const quote = key(
      uid,
      plan.data.version,
      input.interval,
      price.data.version,
      input.coupon ?? null,
      couponVersion,
      amount,
      previous,
    );
    const details = {
      interval: input.interval,
      amount,
      discount: off,
      currency: "INR" as const,
      quote,
      previous,
      coupon: input.coupon ?? null,
    };
    if (!confirm) return { details };
    if (!orderId || !("quote" in input) || quote !== input.quote)
      throw failedPrecondition("Review the updated price.");
    const subscription = await mockProvider().createSubscription(
      renewal ? String(member?.get("subscriptionId")) : key("subscription", orderId),
    );
    const order: Order = {
      ...details,
      uid,
      orderId,
      providerId: mockProvider().checkoutReference(orderId),
      planId: "premium",
      planVersion: plan.data.version,
      priceVersion: price.data.version,
      name: plan.data.name,
      curriculumId: plan.data.curriculumId,
      subscriptionId: subscription.subscriptionId,
      created: now,
      expires: now + 15 * 60000,
      status: "created",
      sequence: 0,
      refunded: 0,
      capturedAt: null,
      periodStart: null,
      periodEnd: null,
    };
    tx.create(store.doc("paymentOrders/" + orderId), order);
    tx.create(store.doc("checkoutSessions/" + orderId), {
      uid,
      orderId,
      status: "created",
      expires: order.expires,
      coupon: order.coupon,
      couponVersion,
    });
    tx.set(slot, { orderId });
    for (const ref of refs) tx.set(ref, { reserved: FieldValue.increment(1) }, { merge: true });
    audit(tx, uid, "checkout_created", orderId);
    return { orderId };
  });
  if (result.orderId) return { order: project(await reconcile(result.orderId)) };
  return result.details;
}
export function project(o: Order) {
  const {
    orderId,
    name,
    interval,
    amount,
    discount,
    currency,
    status,
    refunded,
    created,
    periodStart,
    periodEnd,
    expires,
  } = o;
  return {
    orderId,
    name,
    interval,
    amount,
    discount,
    currency,
    status,
    refunded,
    created,
    periodStart,
    periodEnd,
    expires,
  };
}
