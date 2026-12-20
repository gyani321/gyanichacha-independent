import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { receiveNotification } from "../functions/lib/modules/billing/settlement.js";
import { localBilling } from "../functions/lib/modules/billing/provider.js";
assert(localBilling());
delete process.env.MOCK_BILLING_SIGNING_KEY;
initializeApp({ projectId: "demo-gyanichacha" });
const db = getFirestore(),
  auth = getAuth();
const student = "learner6@example.test",
  admin = "admin73@example.test",
  other = "learner2@example.test";
const uid = (await auth.getUserByEmail(student)).uid;
const second = (await auth.getUserByEmail(other)).uid;
const tokens = new Map();
async function call(name, data, email = student, expected = 200) {
  if (!tokens.has(email)) {
    const r = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: "correct-horse-9", returnSecureToken: true }),
      },
    );
    tokens.set(email, (await r.json()).idToken);
  }
  const r = await fetch("http://127.0.0.1:3001/api/backend/" + name, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + tokens.get(email) },
    body: JSON.stringify({ data }),
  });
  const body = await r.json();
  if (!expected) return r.status;
  assert.equal(r.status, expected, name + " " + data.op + " " + JSON.stringify(body.error));
  return body.result;
}
const bill = (data, email = student, status = 200) => call("studentBilling", data, email, status);
const staff = (data, status = 200) => call("billingAdmin", data, admin, status);
const member = db.doc("memberships/" + uid);
const balance = async () => (await db.doc("learnerState/" + uid).get()).get("coinBalance");
const before = await balance();
const owned = (await call("getMembership", {})).rows.find((r) => !r.locked);
assert(owned);
const planVersion = (await staff({ op: "overview" })).planVersion;
const price = {
  interval: "monthly",
  amount: 12345,
  currency: "INR",
  active: true,
  version: 0,
  planVersion,
};
const quote = { op: "quote", interval: "monthly" };
await bill(quote, student, 400);
await call("billingAdmin", { op: "overview" }, student, 403);
await call("billingAdmin", { op: "price", price }, student, 403);
await staff({ op: "price", price: { ...price, amount: 1.2 } }, 400);
for (const interval of ["monthly", "quarterly", "annual"])
  await staff({ op: "price", price: { ...price, interval } });
await staff({ op: "price", price }, 400);
await bill(quote, other, 400);
await bill({ ...quote, amount: 1 }, student, 400);
await bill({ ...quote, paid: true }, student, 400);
const stale = await bill(quote);
await staff({ op: "price", price: { ...price, version: 1, active: false } });
await bill(quote, student, 400);
await staff({ op: "price", price: { ...price, version: 2 } });
const payload = (q) => ({
  op: "checkout",
  interval: q.interval,
  ...(q.coupon ? { coupon: q.coupon } : {}),
  quote: q.quote,
  requestId: randomUUID(),
});
await bill(payload(stale), student, 400);
const coupon = {
  code: "DEMO82",
  planId: "premium",
  mode: "percent",
  value: 15,
  starts: Date.now() - 60000,
  ends: Date.now() + 3600000,
  limit: 1,
  perAccount: 1,
  active: true,
  version: 0,
};
await staff({ op: "coupon", coupon });
await staff({
  op: "coupon",
  coupon: { ...coupon, code: "FIXED82", mode: "fixed", value: 345, limit: 5 },
});
await staff({ op: "coupon", coupon: { ...coupon, code: "ENDED", ends: Date.now() - 1 } });
await bill({ ...quote, coupon: "ENDED" }, student, 400);
assert.equal((await bill({ ...quote, coupon: "FIXED82" })).amount, 12000);
console.log(
  "PASS active, inactive and stale price versions, adult scope, forged claims, fixed and expired coupons",
);
const selection = { ...quote, coupon: coupon.code };
const discounted = await bill(selection);
assert.equal(discounted.amount, 10494);
const request = payload(discounted);
await bill({ ...request, amount: 2 }, student, 400);
const { order } = await bill(request);
const id = order.orderId;
assert.equal(order.status, "pending");
assert.equal((await bill(request)).order.orderId, id);
await bill({ op: "status", orderId: id }, other, 403);
assert.deepEqual((await bill({ op: "history" }, other)).orders, []);
await bill({ op: "status", orderId: id, status: "paid" }, student, 400);
assert.notEqual((await member.get()).get("status"), "active");
const secret = randomBytes(32).toString("hex");
const sign = (raw) => createHmac("sha256", secret).update(raw).digest("hex");
function notification(orderId, sequence, sentAt = Date.now()) {
  const raw = Buffer.from(
    JSON.stringify({ eventId: randomBytes(32).toString("hex"), orderId, sequence, sentAt }),
  );
  return [raw, sign(raw)];
}
const receive = (event) => receiveNotification(...event);
const remote = (id) => db.doc("mockPayments/" + id);
const authorize = notification(id, 2);
await assert.rejects(receive(authorize));
process.env.MOCK_BILLING_SIGNING_KEY = secret;
await assert.rejects(
  receiveNotification(Buffer.concat([authorize[0], Buffer.from(" ")]), authorize[1]),
);
await assert.rejects(receive(notification(id, 2, Date.now() - 600000)));
assert((await db.collection("billingEvents").limit(1).get()).empty);
await assert.rejects(receive(authorize));
await remote(id).update({ status: "authorized", sequence: 2 });
await staff({ op: "reconcile", orderId: id });
assert.equal((await bill({ op: "status", orderId: id })).status, "authorized");
assert.equal(await receive(authorize), "duplicate");
const settle = async (id, status = "paid", sequence = 2) => {
  await remote(id).update({ status, sequence, capturedAt: status === "paid" ? Date.now() : null });
  const event = notification(id, sequence);
  assert.equal(await receive(event), "applied");
  return event;
};
const paid = await settle(id, "paid", 3);
const end = async () => (await member.get()).get("expiresAt").toMillis();
const firstEnd = await end();
assert.equal(await receive(paid), "duplicate");
assert.equal(await receive(notification(id, 2)), "ignored");
assert.equal(await end(), firstEnd);
assert.equal((await db.collection("billingReceipts").get()).size, 1);
assert.equal((await call("getMembership", {})).status, "active");
await call("getLearningResource", { contentId: "p81-0" });
await bill(selection, student, 400);
console.log(
  "PASS signed capture, raw tamper, missing configuration, stale and duplicate events, reconciliation, activation and isolated history",
);
const create = async (extra = {}) =>
  (await bill(payload(await bill({ ...quote, ...extra })))).order.orderId;
const failed = await create();
await settle(failed, "failed");
assert.equal(await end(), firstEnd);
const renewed = await create({ interval: "quarterly" });
await settle(renewed);
assert((await end()) > firstEnd);
const sub = (await member.get()).get("subscriptionId");
await bill({ op: "stopRenewal", subscriptionId: sub, confirm: true }, other, 403);
await bill({ op: "stopRenewal", subscriptionId: sub, confirm: true });
assert.equal((await member.get()).get("cancelAtEnd"), true);
await bill(quote, student, 400);
await call("getLearningResource", { contentId: "p81-0" });
await member.update({ expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
assert.equal((await call("getMembership", {})).status, "expired");
await call("getLearningResource", { contentId: "p81-0" }, student, 403);
await call("getLearningResource", { contentId: "p81-4" });
await call("getLearningResource", { contentId: owned.id });
console.log(
  "PASS renewal, failed renewal, end cancellation, expiry, free learning and independent coin grant",
);
const refundId = await create();
await settle(refundId);
const refund = {
  op: "refund",
  orderId: refundId,
  amount: 345,
  requestId: randomUUID(),
  confirm: true,
};
await call("billingAdmin", refund, student, 403);
await staff({ ...refund, confirm: false }, 400);
await staff(refund);
await staff(refund);
assert.equal((await bill({ op: "status", orderId: refundId })).refunded, 345);
await call("getLearningResource", { contentId: "p81-0" });
await staff({ ...refund, amount: 12000, requestId: randomUUID() });
assert.equal((await member.get()).get("status"), "revoked");
assert.equal((await bill({ op: "status", orderId: refundId })).status, "refunded");
await call("getLearningResource", { contentId: owned.id });
assert.equal(await balance(), before);
console.log(
  "PASS unauthorized and unconfirmed refunds denied, partial and full refunds, retry safety, wallet unchanged",
);
await db.doc("studentProfiles/" + second).update({ grade: 6 });
const race = { ...coupon, code: "RACE82" };
await staff({ op: "coupon", coupon: race });
const buyers = [student, other];
const orders = await Promise.all(
  buyers.map(async (email) => payload(await bill({ ...quote, coupon: race.code }, email))),
);
const results = await Promise.all(orders.map((r, i) => bill(r, buyers[i], 0)));
assert.deepEqual([...results].sort(), [200, 400]);
const winner = results.indexOf(200);
const pending = (await bill(orders[winner], buyers[winner])).order;
await bill({ op: "cancelOrder", orderId: pending.orderId }, buyers[winner]);
assert.equal((await db.doc("billingUsage/RACE82").get()).get("reserved"), 0);
const expired = await create({ coupon: race.code });
await db.doc("paymentOrders/" + expired).update({ expires: Date.now() - 1 });
assert.equal((await bill({ op: "status", orderId: expired })).status, "expired");
const finalId = await create({ coupon: "FIXED82" });
await settle(finalId);
await staff({
  op: "revoke",
  subscriptionId: (await member.get()).get("subscriptionId"),
  confirm: true,
});
assert.equal((await call("getMembership", {})).status, "revoked");
await bill({ ...quote, coupon: "FIXED82" }, student, 400);
assert.equal((await staff({ op: "overview" })).refunds.length, 2);
console.log(
  "PASS coupon race, reservation release, account cap, expired session, revocation and refund audit",
);
