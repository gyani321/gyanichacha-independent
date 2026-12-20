# Phase 8.2 · Payment and subscription infrastructure

## Scope and recovery

The work builds on uncommitted Phase 8.1 at HEAD 4b572ccf2eaf3d64de03b6e7d721589da25b68a5. Before editing, the 55 changed or untracked files were archived and their ZIP integrity verified at .playwright/phase81-4b572cc.zip. The archive is local and ignored by Git. For recovery, compare its contents against the working tree in a separate directory. HEAD alone does not include Phase 8.1.

No commits, pushes, deployments, external gateway requests, paid services, merchant accounts, provider packages or credentials were added. All writes during verification targeted disposable demo emulators. The approved adult-only staging boundary and deny-all direct-client policy remain unchanged.

## Delivered

- [Payment architecture](PAYMENT_ARCHITECTURE.md) covers interval pricing, versioned coupons, order creation, provider abstraction, verified billing events and history.
- [Payment security](PAYMENT_SECURITY_MODEL.md) records the independent payment ledger, HMAC verification, retry behavior, permission checks and mock isolation.
- [Subscription lifecycle](SUBSCRIPTION_LIFECYCLE.md) explains activation, manual renewal, failed renewal, cancellation, refunds, expiry and existing earned rights.
- The existing membership pages now include **Billing & order history** for adult learners and **Billing** for Super Admin. The local harness exposes a clearly labelled simulation. Hosted checkout and mock administration are disabled. Free learning remains independent.
- [Test matrix](PHASE_08_2_TEST_MATRIX.md) provides the local verification results and reproduction procedure.

## Local evidence

Lint, strict type checks, the 203-page production build, 225 unit tests, 16 Firebase regression tests, all five billing probe groups and Chrome checks passed. Figures and account references in these screenshots are synthetic.

| Screen | English desktop | Hindi mobile |
| --- | --- | --- |
| Price review and payment history | [Desktop](screenshots/phase-08-2/checkout-en.png) | [Mobile](screenshots/phase-08-2/checkout-hi.png) |
| Super Admin billing | [Desktop](screenshots/phase-08-2/admin-en.png) | [Mobile](screenshots/phase-08-2/admin-hi.png) |

[Public premium page](screenshots/phase-08-2/premium.png) continues to state that payments are unavailable.

## Operating limits

A mock notification and emulator ledger demonstrate the data flow. No payment provider or public endpoint is connected. No automatic charge, legal tax invoice, hosted webhook or background recovery job exists. This phase models one billable Premium plan across three intervals. Current coupon limits, single-coupon checkout, reservation timing and refund treatment are test decisions. Administrative history and recovery queries are bounded.

See [owner requirements](BILLING_CONFIGURATION_REQUIREMENTS.md) and [provider integration](PAYMENT_PROVIDER_INTEGRATION_GUIDE.md) before any separate Razorpay work. Live acceptance remains with the owner.
