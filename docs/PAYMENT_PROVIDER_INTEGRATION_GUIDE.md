# Future provider integration guide

## Current contract

The server-only PaymentProvider interface is in functions/src/modules/billing/provider.ts. Its operations cover checkout reference mapping and creation, payment verification, subscription creation and management, signed notification verification, cancellation, refund and reconciliation. Only the isolated mock implements it. There is no SDK, account connection, provider redirect or public webhook listener. Pricing and payment histories never use the GyaniCoin ledger.

A mock payment snapshot carries the local order ID, provider mapping, currency, amount, sequence, normalized status, cumulative refunded amount and authoritative capture time. Raw signed notifications contain only an event identity, local order reference, sequence and delivery timestamp. The test fixture changes independent mock provider records directly inside disposable Firestore. The browser has no command for this. The mock signature format, reference digests and sequence scheme are specific to the simulator.

## Steps after separate owner approval

1. Obtain the [owner decisions](BILLING_CONFIGURATION_REQUIREMENTS.md), record test-mode authorization, then verify the chosen provider's current official documentation and SDK/runtime compatibility. Confirm the smallest necessary dependencies and obtain separate installation approval.
2. Introduce a server-only adapter and explicit provider selection. Separate local, sandbox and live environments. Use opaque local references and store an authenticated mapping to external merchant, order, payment, refund and subscription IDs. Translate provider data to normalized snapshots. Never derive payment state from callback parameters alone.
3. Keep outbound calls outside Firestore retry callbacks. The current mock's subscription methods are pure, deterministic projections used inside transactions. A network adapter needs a committed command record, idempotency key, provider call and transactional acknowledgement. Cover timeouts after remote success and retries after a local write failure.
4. Configure provider sandbox credentials through server secret management. Add approved origin and redirect rules. Build the provider checkout surface only for an eligible payer. Verify order, payer binding, merchant, amount, currency, capture and subscription status through trusted provider lookups.
5. Only after explicit endpoint approval, add a separate bounded raw-body handler. Follow the provider's precise signature, key rotation, delivery identity, replay and retry protocol. Persist authenticated notifications before acknowledgement. Implement ordering using documented provider semantics or authoritative re-fetches. Never register the mock as an HTTP endpoint.
6. Add a separately reviewed verified source to the existing resolver. Configure real period, cancellation, dispute, grace, refund and renewal rules. Provide recovery for sleeping hosts and missed notifications. Confirm required indexes, monitoring, service availability and operating costs before approving any infrastructure.
7. Exercise sandbox failures, duplicates, delayed delivery, wrong merchant and amounts, subscription races, refunds, chargebacks, downtime and recovery. Obtain separate approval before production credentials, endpoint activation, deployment or transactions.

No part of this guide authorizes a Razorpay integration.
