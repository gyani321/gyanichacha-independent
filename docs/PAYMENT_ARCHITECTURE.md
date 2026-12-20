# Phase 8.2 payment architecture

## Boundary

The payment module lives under functions/src/modules/billing. Two private operations run through the existing authenticated Next API. The student operation resolves an active self-declared adult through the existing learner, account and staging checks. The administrative operation resolves a verified active Super Admin. The mock runs only inside the explicit disposable demo harness. There is no gateway route, client-side payment SDK, deployed function, scheduler or real debit.

The existing membershipPlans/premium document defines the name, bilingual capabilities, status, academic scope and revision. The earlier optional metadata is reference information. Each checkout price belongs to one plan revision and interval. Editing the plan makes older prices unavailable for new quotes until reconfigured. There is no default purchasable price.

## Storage inventory

| Collection | Key and purpose |
| --- | --- |
| billingPrices | monthly, quarterly or annual. INR integer paise, active flag, planVersion and optimistic version. Each save creates an immutable revisions child. |
| billingCoupons | Normalized code. Premium applicability, fixed paise or whole percentage, UTC millisecond bounds, active flag, global and account limits, version and revisions child. |
| billingUsage and billingAccounts | Global code and digest of payer plus code. Independent reserved and used counters. Editing a code preserves its counts. |
| billingSessions | Payer UID. One pointer to an open order. |
| checkoutSessions | Deterministic order ID. Payer, status, coupon revision and expiry. |
| paymentOrders | Digest of authenticated UID and request UUID. Original quote, scope, plan and price versions, amount after discount, currency, interval, order and provider references, previous order, sequence, payment state, timestamps, cumulative refund and service period. |
| mockPayments | Emulator-only provider records and refund request deduplication. No gateway credentials or client writes. |
| billingEvents | Verified event identity, order, sequence, delivery time and processing state. No raw payment payload stored. |
| billingSubscriptions | Subscription reference, payer, latest order, period end, interval, cancellation, renewal failure and revocation state. |
| memberships | Existing profile-scoped entitlement projection. Local verified billing uses source mock-billing. The legacy simulation source stays separate. |
| billingReceipts | One internal payment record per capture. Invoice availability is false. |
| refundRequests and billingRefunds | Authorized intent keyed by actor and request UUID, plus applied refund deltas keyed by order and provider sequence. |
| billingAudit | Append-only through handlers. Actor, action, reference and server timestamp. |

## Checkout

1. The server loads the active plan, eligible curriculum and price. It normalizes a supplied coupon, checks validity and capacity and calculates the exact quote. A percentage floors fractional paise. Zero or negative totals are rejected. Quotes do not reserve inventory.
2. Confirmation sends a request UUID and the returned quote identifier. The server recomputes the quote and checks the versions in a Firestore transaction. The identifier detects changes. It is not payment authorization.
3. The transaction creates the order, session, payer pointer, audit and both coupon reservations. Duplicate requests with matching details return the same order. A changed request conflicts. The mock creates an independent idempotent provider record after the local order exists.
4. The browser may ask for status. The server reads provider state. A signed event can trigger the same application logic internally. Only a verified capture can grant membership. The application transaction advances the order, closes the reservation, updates both subscription and entitlement, records the receipt and writes the audit.
5. Failed, cancelled or expired uncharged orders release reservations. Capture consumes a coupon once, including when a refund follows. A bounded lazy cleanup checks the payer's previous session and up to ten open sessions for the requested code. No background worker runs.

Student history returns up to 50 own records, sorted within the returned set. Admin tables are bounded to 50 rows each. Event recovery examines up to 20 unresolved notifications for an order per run. Reconciliation may need another pass. Plan pagination, composite indexes and continuous recovery before a live launch.

See [security](PAYMENT_SECURITY_MODEL.md), [lifecycle](SUBSCRIPTION_LIFECYCLE.md) and [future integration](PAYMENT_PROVIDER_INTEGRATION_GUIDE.md).
