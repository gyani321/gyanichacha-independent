# Payment security model

## Isolation

The default runtime offers no payment provider. The server requires explicit isolated billing test mode, TEST_NEXT_BACKEND, development app mode, emulator flag, matching demo-gyanichacha project identifiers and exact local Auth and Firestore endpoints. Known hosting markers including Render reject the mock. The production build is exercised locally with these demo settings. Never configure test flags on a hosted service. Phase 8.1 access also checks the demo environment before trusting a mock-billing membership.

Hosted users can read authorized history. Checkout, price and coupon changes, provider actions and mock subscription writes fail closed outside the local harness. Direct-client Firestore policies are unchanged. Only studentBilling and billingAdmin are allowlisted. No webhook or simulated success operation is exported in the transport.

## Authorization and data

- A user needs verified authentication, active status, staging eligibility, completed learning setup and a stored adult declaration. The payer and profile are resolved from authentication. Guardian-managed profiles cannot initiate orders. Status and cancellation checks bind to the authenticated owner.
- Billing administration requires the stored Super Admin role. Refund requests require positive integer amounts, explicit confirmation, unique request IDs and available captured balance. A request is audited before provider processing. Duplicate IDs cannot change the order or amount. The mock checks cumulative refunds transactionally. Payment deltas and membership effects are reconciled separately. Retrying the same request can complete an interrupted refund.
- The mock ledger never reads or writes coin balances. GyaniCoins remain non-transferable virtual educational points without monetary value. No card numbers, CVV, UPI PIN, provider secret, tax identity or raw gateway payload belongs in the product database or browser.
- Only the server sets totals and service dates. Inputs use strict schemas. Status strings, injected amounts, fabricated success, another user's UID and extra fields cannot authorize a charge or grant.

## Internal notifications

receiveNotification takes a Buffer and signature. The synthetic adapter verifies a bounded raw body before JSON parsing using HMAC-SHA256, a test-only random key and constant-time comparison. It rejects absent signing configuration, malformed signatures, invalid schemas and timestamps outside a five-minute window. This is an internal mock contract. No public endpoint exists.

An authenticated event is persisted as pending. A conflicting identity is rejected. The event cannot prescribe a payment amount or success. Processing fetches an authoritative snapshot and validates order reference, provider reference, amount, currency, capture time, state and sequence. The transaction records processing with the economic effects. Duplicates and older snapshots cannot extend a period or roll back a settled charge. A transient failure leaves retry state. Admin reconciliation verifies the latest snapshot and revisits pending and retry entries. Invalid signatures never create inbox records.

No live provider has been evaluated. Provider-specific authentication, domain separation, secret rotation, durable retries, alerting, reconciliation reports, retention, redaction review, incident response and legal review remain launch work.
