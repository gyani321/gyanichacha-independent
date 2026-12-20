import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { permissionDenied } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import { failedPrecondition } from "../cms/shared";
import { forward, key, reference, snapshot, type Snapshot } from "./model";

export function localBilling(e: Readonly<Record<string, string | undefined>> = process.env) {
  const demo = "demo-gyanichacha";
  return (
    e.BILLING_TEST_MODE === "isolated" &&
    e.TEST_NEXT_BACKEND === "true" &&
    e.NEXT_PUBLIC_APP_ENV === "development" &&
    e.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" &&
    e.GCLOUD_PROJECT === demo &&
    e.FIREBASE_ADMIN_PROJECT_ID === demo &&
    e.NEXT_PUBLIC_FIREBASE_PROJECT_ID === demo &&
    e.FIRESTORE_EMULATOR_HOST === "127.0.0.1:8080" &&
    e.FIREBASE_AUTH_EMULATOR_HOST === "127.0.0.1:9099" &&
    !e.RENDER &&
    !e.RENDER_SERVICE_ID &&
    !e.K_SERVICE &&
    !e.VERCEL &&
    !e.FUNCTION_TARGET
  );
}
export function requireLocal() {
  if (!localBilling()) throw permissionDenied("Payment processing is disabled.");
}

const notification = z
  .object({
    eventId: reference,
    orderId: reference,
    sequence: z.number().int().nonnegative(),
    sentAt: z.number().int().positive(),
  })
  .strict();
export type Notification = z.infer<typeof notification>;
export type ProviderSubscription = {
  subscriptionId: string;
  cancelAtEnd: boolean;
  revoked: boolean;
};
export interface PaymentProvider {
  readonly name: string;
  checkoutReference(orderId: string): string;
  createCheckout(orderId: string, amount: number): Promise<Snapshot>;
  verifyPayment(orderId: string): Promise<Snapshot>;
  createSubscription(subscriptionId: string): Promise<ProviderSubscription>;
  manageSubscription(id: string, action: "cancel_at_end" | "revoke"): Promise<ProviderSubscription>;
  verifyWebhook(body: Buffer, signature: string): Notification;
  cancel(orderId: string, expired: boolean): Promise<Snapshot>;
  refund(orderId: string, amount: number, requestId: string): Promise<Snapshot>;
  reconcile(orderId: string): Promise<Snapshot>;
}

// Independent synthetic provider state permits testing a lost webhook or a crash
// after the provider accepted a request. No client or HTTP event injection route.
export function mockProvider(): PaymentProvider {
  requireLocal();
  const remote = (id: string) => db().doc("mockPayments/" + reference.parse(id));
  async function verifyPayment(id: string) {
    requireLocal();
    return snapshot.parse((await remote(id).get()).data());
  }
  async function change(id: string, fn: (before: Snapshot) => Snapshot, requestId?: string) {
    requireLocal();
    return db().runTransaction(async (tx) => {
      const ref = remote(id);
      const before = snapshot.parse((await tx.get(ref)).data());
      const request = requestId ? ref.collection("refunds").doc(reference.parse(requestId)) : null;
      if (request && (await tx.get(request)).exists) return before;
      const after = snapshot.parse(fn(before));
      if (!forward(before, after)) throw failedPrecondition("Invalid provider transition.");
      tx.set(ref, after);
      if (request) tx.create(request, { sequence: after.sequence });
      return after;
    });
  }
  return {
    name: "mock",
    checkoutReference: (id) => key("mock", id),
    async createCheckout(orderId, amount) {
      requireLocal();
      const ref = remote(orderId);
      return db().runTransaction(async (tx) => {
        const existing = await tx.get(ref);
        if (existing.exists) return snapshot.parse(existing.data());
        const initial = snapshot.parse({
          orderId,
          providerId: key("mock", orderId),
          amount,
          currency: "INR",
          status: "pending",
          sequence: 1,
          refunded: 0,
          capturedAt: null,
        });
        tx.create(ref, initial);
        return initial;
      });
    },
    verifyPayment,
    reconcile: verifyPayment,
    async createSubscription(subscriptionId) {
      requireLocal();
      return { subscriptionId, cancelAtEnd: false, revoked: false };
    },
    async manageSubscription(subscriptionId, action) {
      requireLocal();
      return {
        subscriptionId,
        cancelAtEnd: action === "cancel_at_end",
        revoked: action === "revoke",
      };
    },
    verifyWebhook(body, signature) {
      requireLocal();
      const secret = process.env.MOCK_BILLING_SIGNING_KEY;
      if (
        !secret ||
        secret.length < 32 ||
        body.length > 16384 ||
        !/^\w{64}$/.test(signature) ||
        !/^[a-f0-9]+$/.test(signature)
      )
        throw permissionDenied();
      const expected = createHmac("sha256", secret).update(body).digest();
      if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) throw permissionDenied();
      const event = notification.parse(JSON.parse(body.toString("utf8")));
      if (Math.abs(Date.now() - event.sentAt) > 300000)
        throw permissionDenied("Stale notification.");
      return event;
    },
    async cancel(id, expired) {
      return change(id, (s) => ({
        ...s,
        status: expired ? "expired" : "cancelled",
        sequence: s.sequence + 1,
      }));
    },
    async refund(id, amount, requestId) {
      return change(
        id,
        (s) => {
          if (
            !s.capturedAt ||
            !Number.isSafeInteger(amount) ||
            amount <= 0 ||
            s.refunded + amount > s.amount
          )
            throw failedPrecondition("Invalid refund.");
          return {
            ...s,
            refunded: s.refunded + amount,
            status: s.refunded + amount === s.amount ? "refunded" : "partially_refunded",
            sequence: s.sequence + 1,
          };
        },
        requestId,
      );
    },
  };
}
