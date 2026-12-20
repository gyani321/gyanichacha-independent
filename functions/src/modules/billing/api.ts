import { FieldValue } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { db } from "../accounts/provisioning";
import { loadCmsCaller, isSuperAdmin, failedPrecondition, isoOf } from "../cms/shared";
import { permissionDenied } from "../../utils/errors";
import { parseInput } from "../../utils/validation";
import { resolveLearner, loadEligibleCurricula } from "../learning/learning";
import { checkout, project } from "./checkout";
import {
  code,
  couponSchema,
  intervals,
  key,
  money,
  priceSchema,
  reference,
  type Order,
} from "./model";
import { audit, getOrder, reconcile } from "./settlement";
import { localBilling, mockProvider, requireLocal } from "./provider";

const options = { enforceAppCheck: false, cors: true };
const selection = { interval: intervals, coupon: code.optional() };
const student = z.discriminatedUnion("op", [
  z.object({ op: z.literal("history") }).strict(),
  z.object({ op: z.literal("quote"), ...selection }).strict(),
  z
    .object({
      op: z.literal("checkout"),
      ...selection,
      quote: reference,
      requestId: z.string().uuid(),
    })
    .strict(),
  z.object({ op: z.enum(["status", "cancelOrder"]), orderId: reference }).strict(),
  z
    .object({ op: z.literal("stopRenewal"), subscriptionId: reference, confirm: z.literal(true) })
    .strict(),
]);

async function manage(uid: string, id: string, revoke: boolean) {
  const provider = mockProvider();
  const store = db();
  await store.runTransaction(async (tx) => {
    const ref = store.doc("billingSubscriptions/" + id);
    const record = await tx.get(ref);
    const payer = record.get("uid");
    if (!record.exists || (!revoke && payer !== uid)) throw permissionDenied();
    const member = store.doc("memberships/" + payer);
    if ((await tx.get(member)).get("subscriptionId") !== id || record.get("revoked"))
      throw failedPrecondition("Subscription unavailable.");
    if (!revoke && (await tx.get(store.doc("billingSessions/" + payer))).exists)
      throw failedPrecondition("Close pending checkout first.");
    const sub = await provider.manageSubscription(id, revoke ? "revoke" : "cancel_at_end");
    tx.update(ref, { ...sub });
    tx.update(
      member,
      revoke
        ? { status: "revoked", revokedAt: FieldValue.serverTimestamp() }
        : { cancelAtEnd: true },
    );
    audit(tx, uid, revoke ? "revoked" : "cancel_at_end", id);
  });
}

export const studentBilling = onCall(options, async (request) => {
  const input = parseInput(student, request.data);
  const learner = await resolveLearner(request);
  const store = db(),
    uid = learner.uid;
  const user = await store.doc("users/" + uid).get();
  if (
    learner.kind !== "adult" ||
    user.get("accountKind") !== "adult-learner" ||
    user.get("adultConfirmed") !== true
  )
    throw permissionDenied();
  if (input.op === "history") {
    const [orders, member, plan] = await Promise.all([
      store.collection("paymentOrders").where("uid", "==", uid).limit(50).get(),
      store.doc("memberships/" + uid).get(),
      store.doc("membershipPlans/premium").get(),
    ]);
    const enabled = localBilling();
    const eligible =
      enabled &&
      plan.get("status") === "active" &&
      (!plan.get("curriculumId") ||
        (await loadEligibleCurricula(learner)).curricula.some(
          (c) => c.id === plan.get("curriculumId"),
        ));
    const prices = eligible
      ? (await store.collection("billingPrices").limit(3).get()).docs.flatMap((d) => {
          const p = priceSchema.safeParse(d.data());
          return p.success && p.data.active && p.data.planVersion === plan.get("version")
            ? [p.data]
            : [];
        })
      : [];
    return {
      enabled,
      name: plan.get("name") ?? "Premium",
      prices,
      orders: orders.docs
        .map((d) => project(d.data() as Order))
        .sort((a, b) => b.created - a.created),
      subscriptionId: member.get("subscriptionId") ?? null,
      cancelAtEnd: member.get("cancelAtEnd") === true,
      expiresAt: isoOf(member.get("expiresAt")),
      active: member.get("status") === "active" && member.get("expiresAt")?.toMillis() > Date.now(),
    };
  }
  requireLocal();
  if (input.op === "stopRenewal") {
    await manage(uid, input.subscriptionId, false);
    return { ok: true };
  }
  if ("orderId" in input) {
    const order = await store.doc("paymentOrders/" + input.orderId).get();
    if (order.get("uid") !== uid) throw permissionDenied();
    return project(await reconcile(input.orderId, input.op === "cancelOrder"));
  }
  return checkout(learner, input, input.op === "checkout");
});

const admin = z.discriminatedUnion("op", [
  z.object({ op: z.literal("overview") }).strict(),
  z.object({ op: z.literal("price"), price: priceSchema }).strict(),
  z.object({ op: z.literal("coupon"), coupon: couponSchema }).strict(),
  z.object({ op: z.literal("reconcile"), orderId: reference }).strict(),
  z
    .object({ op: z.literal("revoke"), subscriptionId: reference, confirm: z.literal(true) })
    .strict(),
  z
    .object({
      op: z.literal("refund"),
      orderId: reference,
      amount: money,
      requestId: z.string().uuid(),
      confirm: z.literal(true),
    })
    .strict(),
]);
export const billingAdmin = onCall(options, async (request) => {
  const caller = await loadCmsCaller(request);
  if (!isSuperAdmin(caller)) throw permissionDenied();
  const uid = caller.uid,
    store = db();
  const input = parseInput(admin, request.data);
  if (input.op === "overview") {
    const [plan, prices, coupons, orders, subs, refunds, events, logs] = await Promise.all([
      store.doc("membershipPlans/premium").get(),
      store.collection("billingPrices").limit(3).get(),
      store.collection("billingCoupons").limit(50).get(),
      store.collection("paymentOrders").orderBy("created", "desc").limit(50).get(),
      store.collection("billingSubscriptions").limit(50).get(),
      store.collection("billingRefunds").orderBy("at", "desc").limit(50).get(),
      store.collection("billingEvents").orderBy("receivedAt", "desc").limit(50).get(),
      store.collection("billingAudit").orderBy("at", "desc").limit(50).get(),
    ]);
    return {
      enabled: localBilling(),
      planVersion: plan.get("version") ?? 0,
      prices: prices.docs.map((d) => d.data()),
      coupons: coupons.docs.map((d) => d.data()),
      orders: orders.docs.map((d) => project(d.data() as Order)),
      subscriptions: subs.docs.map((d) => d.data()),
      refunds: refunds.docs.map((d) => d.data()),
      events: events.docs.map((d) => ({
        orderId: d.get("orderId"),
        sequence: d.get("sequence"),
        status: d.get("status"),
      })),
      audit: logs.docs.map((d) => ({
        action: d.get("action"),
        ref: d.get("ref"),
        actor: d.get("actor"),
        at: isoOf(d.get("at")),
      })),
    };
  }
  requireLocal();
  if (input.op === "revoke") {
    await manage(uid, input.subscriptionId, true);
    return { ok: true };
  }
  if (input.op === "refund") {
    const requestKey = key(uid, input.requestId);
    const ref = store.doc("refundRequests/" + requestKey);
    await store.runTransaction(async (tx) => {
      const prior = await tx.get(ref);
      if (prior.exists) {
        if (prior.get("orderId") !== input.orderId || prior.get("amount") !== input.amount)
          throw failedPrecondition("Refund request conflict.");
        return;
      }
      const order = await tx.get(store.doc("paymentOrders/" + input.orderId));
      if (
        !["paid", "partially_refunded"].includes(order.get("status")) ||
        input.amount > order.get("amount") - order.get("refunded")
      )
        throw failedPrecondition("Refund unavailable.");
      tx.create(ref, { uid, orderId: input.orderId, amount: input.amount, status: "requested" });
      audit(tx, uid, "refund_requested", input.orderId);
    });
    await mockProvider().refund(input.orderId, input.amount, requestKey);
    await reconcile(input.orderId);
    await ref.update({ status: "completed" });
    return { ok: true };
  }
  if (input.op === "reconcile") {
    await getOrder(input.orderId);
    await reconcile(input.orderId);
    await store.runTransaction(async (tx) => audit(tx, uid, "reconciled", input.orderId));
    return { ok: true };
  }
  const value = input.op === "price" ? input.price : input.coupon;
  const id = input.op === "price" ? input.price.interval : input.coupon.code;
  const ref = store.doc((input.op === "price" ? "billingPrices/" : "billingCoupons/") + id);
  return store.runTransaction(async (tx) => {
    const current = await tx.get(ref);
    if ((current.get("version") ?? 0) !== value.version)
      throw failedPrecondition("Stale configuration.");
    if (input.op === "price") {
      const plan = await tx.get(store.doc("membershipPlans/premium"));
      if (
        !plan.exists ||
        plan.get("version") !== input.price.planVersion ||
        (input.price.active && plan.get("status") !== "active")
      )
        throw failedPrecondition("Configure the plan first.");
    }
    const next = { ...value, version: value.version + 1 };
    tx.set(ref, next);
    tx.create(ref.collection("revisions").doc(String(next.version)), {
      ...next,
      actor: uid,
      at: FieldValue.serverTimestamp(),
    });
    audit(tx, uid, input.op + "_v" + next.version, id);
    return { version: next.version };
  });
});
