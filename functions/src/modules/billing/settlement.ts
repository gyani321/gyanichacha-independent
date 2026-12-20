import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "../accounts/provisioning";
import { failedPrecondition } from "../cms/shared";
import {
  captured,
  checked,
  forward,
  key,
  open,
  periodEnd,
  type Order,
  type Snapshot,
} from "./model";
import { mockProvider, requireLocal, type Notification } from "./provider";

type Tx = FirebaseFirestore.Transaction;
export function audit(tx: Tx, actor: string, action: string, ref: string) {
  tx.create(db().collection("billingAudit").doc(), {
    actor,
    action,
    ref,
    at: FieldValue.serverTimestamp(),
  });
}
export function counters(code: string, uid: string) {
  return [db().doc("billingUsage/" + code), db().doc("billingAccounts/" + key(uid, code))];
}
export async function getOrder(id: string) {
  const data = (
    await db()
      .doc("paymentOrders/" + id)
      .get()
  ).data();
  if (!data) throw failedPrecondition("Unknown order.");
  return data as Order;
}

// A verified notification is a read trigger only. Re-read the provider's
// cumulative snapshot to tolerate missing authorizations or reordered refunds.
async function apply(id: string, s: Snapshot, event?: Notification) {
  requireLocal();
  const store = db();
  const ref = store.doc("paymentOrders/" + id);
  return store.runTransaction(async (tx) => {
    const inbox = event ? store.doc("billingEvents/" + event.eventId) : null;
    if (inbox && (await tx.get(inbox)).get("status") === "processed") return "duplicate";
    const order = (await tx.get(ref)).data() as Order | undefined;
    if (!order) throw failedPrecondition("Unknown order.");
    checked(order, s);
    if (event && event.sequence > s.sequence)
      throw failedPrecondition("Provider has not caught up.");
    const finish = () => {
      if (inbox)
        tx.update(inbox, { status: "processed", processedAt: FieldValue.serverTimestamp() });
    };
    if (s.sequence <= order.sequence) {
      finish();
      return "ignored";
    }
    if (!forward(order, s)) throw failedPrecondition("Inconsistent provider transition.");
    const memberRef = store.doc("memberships/" + order.uid);
    const slot = store.doc("billingSessions/" + order.uid);
    const subRef = store.doc("billingSubscriptions/" + order.subscriptionId);
    const [member, session, subscription] = await tx.getAll(memberRef, slot, subRef);
    const closing = open(order.status) && !open(s.status);
    const firstCapture = closing && captured(s.status);
    const current = member?.get("orderId");
    if (closing && session?.get("orderId") !== id)
      throw failedPrecondition("Order no longer current.");
    const now = Date.now();
    let start = order.periodStart,
      end = order.periodEnd;
    if (firstCapture) {
      const continuation = order.previous !== null;
      const priorEnd = member?.get("expiresAt")?.toMillis() ?? 0;
      if (
        continuation &&
        (current !== order.previous ||
          member?.get("status") !== "active" ||
          subscription?.get("cancelAtEnd") ||
          subscription?.get("revoked"))
      )
        throw failedPrecondition("Subscription changed during checkout.");
      if (!continuation && priorEnd > now && member?.get("status") === "active")
        throw failedPrecondition("Membership already active.");
      start = continuation ? Math.max(priorEnd, s.capturedAt!) : s.capturedAt!;
      end = periodEnd(start, order.interval);
    }
    if (closing && order.coupon) {
      const refs = counters(order.coupon, order.uid);
      const usage = await tx.getAll(...refs);
      for (const entry of usage) {
        if (!(entry.get("reserved") > 0)) throw failedPrecondition("Reservation missing.");
        tx.update(entry.ref, {
          reserved: FieldValue.increment(-1),
          used: FieldValue.increment(firstCapture ? 1 : 0),
        });
      }
    }
    if (firstCapture && start && end) {
      const revoked = s.status === "refunded";
      tx.set(subRef, {
        uid: order.uid,
        subscriptionId: order.subscriptionId,
        orderId: id,
        periodEnd: end,
        interval: order.interval,
        cancelAtEnd: false,
        revoked,
        renewalFailed: false,
      });
      tx.set(memberRef, {
        profileId: order.uid,
        source: "mock-billing",
        planId: "premium",
        planVersion: order.planVersion,
        curriculumId: order.curriculumId,
        status: revoked ? "revoked" : "active",
        orderId: id,
        subscriptionId: order.subscriptionId,
        startsAt: order.previous ? member!.get("startsAt") : Timestamp.fromMillis(start),
        expiresAt: Timestamp.fromMillis(end),
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (s.status === "refunded" && current === id) {
      tx.update(memberRef, { status: "revoked", revokedAt: FieldValue.serverTimestamp() });
      tx.update(subRef, { revoked: true });
    } else if (s.status === "failed" && order.previous && current === order.previous) {
      tx.update(subRef, { renewalFailed: true });
    }
    if (s.refunded > order.refunded) {
      tx.create(store.doc("billingRefunds/" + key(id, s.sequence)), {
        orderId: id,
        amount: s.refunded - order.refunded,
        cumulative: s.refunded,
        at: now,
        status: s.status,
      });
    }
    if (closing) tx.delete(slot);
    tx.update(ref, { ...s, periodStart: start, periodEnd: end, checkedAt: now });
    tx.update(store.doc("checkoutSessions/" + id), { status: s.status });
    if (firstCapture)
      tx.create(store.doc("billingReceipts/" + id), {
        orderId: id,
        uid: order.uid,
        amount: order.amount,
        currency: order.currency,
        issuedAt: now,
        kind: "payment_record",
        invoiceAvailable: false,
      });
    audit(tx, "mock", s.status, id);
    finish();
    return "applied";
  });
}

export async function receiveNotification(raw: Buffer, signature: string) {
  const provider = mockProvider();
  const event = provider.verifyWebhook(raw, signature);
  const ref = db().doc("billingEvents/" + event.eventId);
  const duplicate = await db().runTransaction(async (tx) => {
    const old = await tx.get(ref);
    if (old.exists) {
      if (old.get("orderId") !== event.orderId || old.get("sequence") !== event.sequence)
        throw failedPrecondition("Conflicting notification.");
      return old.get("status") === "processed";
    }
    tx.create(ref, { ...event, status: "pending", receivedAt: FieldValue.serverTimestamp() });
    return false;
  });
  if (duplicate) return "duplicate";
  return processPending(event);
}
async function processPending(event: Notification) {
  try {
    const s = await mockProvider().verifyPayment(event.orderId);
    return await apply(event.orderId, s, event);
  } catch (error) {
    const ref = db().doc("billingEvents/" + event.eventId);
    await db().runTransaction(async (tx) => {
      if ((await tx.get(ref)).get("status") !== "processed") tx.update(ref, { status: "retry" });
    });
    throw error;
  }
}
export async function reconcile(id: string, cancel = false) {
  const provider = mockProvider();
  const order = await getOrder(id);
  if (order.status === "created") await provider.createCheckout(id, order.amount);
  let s = await provider.reconcile(id);
  if (open(s.status) && (cancel || order.expires <= Date.now())) {
    try {
      s = await provider.cancel(id, order.expires <= Date.now());
    } catch {
      s = await provider.verifyPayment(id);
      if (open(s.status)) throw failedPrecondition("Cancellation pending.");
    }
  }
  await apply(id, s);
  const pending = await db()
    .collection("billingEvents")
    .where("orderId", "==", id)
    .where("status", "in", ["pending", "retry"])
    .limit(20)
    .get();
  for (const item of pending.docs) await processPending(item.data() as Notification);
  return getOrder(id);
}
