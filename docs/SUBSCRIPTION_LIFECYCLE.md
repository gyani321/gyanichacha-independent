# Payment and membership lifecycle

The following rules are local simulation decisions. Commercial rules need owner approval.

| Payment state | Membership effect |
| --- | --- |
| created, pending, authorized | A checkout exists. No new access. |
| paid | Verified capture creates one period and one internal receipt. |
| failed, expired, cancelled | No new period. An existing paid period keeps its original end. |
| partially_refunded | Record the cumulative refund. Retain existing access. |
| refunded | Revoke the current grant when its funding order is fully refunded. A historical order cannot revoke a newer grant. |

A 15-minute local checkout deadline is enforced on provider reconciliation. Provider capture time must fall in the checkout window. An interrupted creation can be resumed through a retry with the same request ID. Membership dates are server-side Firestore timestamps and entitlement expiry is evaluated on read. No timer or scheduled task is required.

A renewal is a new independently verified order linked to the previous subscription. This simulation requires explicit confirmation for each period. There is no recurring debit, mandate or automatic payment retry. Monthly, quarterly and annual periods add one, three or twelve UTC calendar months, clamping to the last day of shorter months. A renewal begins at the later of capture and the previous period end. A failed renewal marks the subscription and adds no time. No grace period is assumed.

An owner may request cancellation at the end of the paid period after closing a pending checkout. The status remains active through the exclusive end and renewal is blocked. The resolver then reports expiry. A Super Admin may explicitly revoke immediately. Revocation does not itself return money. A full refund of the latest order revokes the projected membership immediately, even for an early renewal. Period-specific proration and restoring prior coverage need commercial decisions before real use.

Free content, earned rewards and valid achievement paths stay independent. Current assessment access is checked on every protected operation. Loss of subscription access preserves saved answers and original deadlines as described in [Phase 8.1](MEMBERSHIP_ARCHITECTURE.md).
