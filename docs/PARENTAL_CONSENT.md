# Parental Consent — Design and Current Limitations (Phase 4B.3)

**Status:** State machine + synthetic emulator fixture implemented and tested
(2026-12-11). **This is not legal parental consent and not real guardian verification.**
No real minor registration is enabled. Real verification requires a reviewed method
(owner/legal decision) before any public launch with minors.

## 1. Consent state machine

States (stored on `consents/consent_{learnerId}`, `consentType: platform_use`,
`policyVersion: dev-2026-12-11`):

```text
pending_verification ──synthetic verify (emulator fixture only)──▶ pending_consent
pending_verification ──guardian declines──▶ declined
pending_consent ──guardian grants──▶ granted ──guardian withdraws──▶ withdrawn
pending_consent ──guardian declines──▶ declined
granted ──expiry time passes──▶ expired (derived; also rules-enforced)
```

- Every transition appends `{status, at, actorUid, method}` to an append-only `history[]`
  and writes an `auditLogs` entry. History is never erased; renewal in production creates a
  new consent record superseding the old one.
- Granting sets `grantedAt` and `expiresAt` (dev fixture: +365 days), activates the
  `parentLinks` link (`viewProgress: true`) and the learner profile (`active`).
- Decline/withdraw revoke the link and suspend the profile in the same transaction.
- Effective access (server-computed and in rules) requires: link `active` ∧ consent
  `granted` ∧ not expired ∧ profile `active`. Pending, declined, withdrawn or expired
  consent never grants access.

## 2. What synthetic verification is (and is not)

- `syntheticVerifyGuardian` simulates an external verification step so transitions can be
  tested end-to-end in the emulator. It records
  `verificationMethod: synthetic_emulator_fixture` and a reference
  (`synthetic-emulator:{learnerId}`); it accepts **no** client-provided verified flag.
- Backend-enforced emulator-only: the callable refuses unless the runtime is the demo
  project (`demo-gyanichacha`) with emulator signals present. It is inaccessible in cloud
  and production environments by construction, and must never be deployed as-is.
- Email verification, an eligibility checkbox and age self-declaration are **not** guardian
  verification and must never be presented as legally verified parental consent.

## 3. Production verification requirements (future, unresolved)

Before real minor accounts can open, the owner must select and legally review a verification
method appropriate for India (DPDP Act child-data obligations), for example:

- Guardian account verified through a trusted channel (e.g. OTP to a guardian-held number,
  or a verified email link **plus** a second factor), with evidence stored server-side only.
- A versioned plain-language guardian notice (EN/HI minimum) with purpose-separated consents
  (account creation, data processing, notifications, leaderboard, payments, AI features).
- Verified guardian authority established server-side (relationship proof), never by client
  assertion; multiple guardians per learner and revocation by any authorized guardian or
  the platform must be designed.
- Age-gating that does not collect dates of birth or identity documents unless the reviewed
  method genuinely requires them; independent minor authentication only after that review.

## 4. Limitations of synthetic testing

- The fixture proves state-machine, authorization and revocation behavior — it proves
  nothing about real guardian identity, authority, or legal validity.
- Expiry in production needs scheduled enforcement + read-time checks (both already modeled:
  `expiresAt` is checked in rules and in the dashboard computation).
- Consent evidence (if any) belongs in private server storage, never in the consent document
  beyond a reference.

## 5. Session, revocation, deletion and retention (production requirements)

Not implemented in 4B.3; required before launch with minors:

- **Session revocation:** on withdrawal/decline/account disablement, revoke refresh tokens
  (`revokeRefreshTokens`) and force re-authentication; short-lived access via token expiry.
- **Cached data:** guardian-managed clients must purge cached learner data on withdrawal
  (server-side denial is authoritative; client caches are a leak risk on shared devices).
- **Account deletion:** guardian- or self-initiated deletion workflow with cooling-off,
  Auth user deletion, profile/link/consent handling per retention law, and audit trail.
- **Retention:** consent history and audit logs retained per legal advice (proof of consent
  may need to outlive the account); learner data minimised and purpose-bound.
- **Notifications:** material consent/status changes notify the guardian through a verified
  channel.

## 6. Current test evidence

State-machine unit tests, callable integration tests (provisioning, idempotency, escalation
rejection, isolation between parents, decline/withdraw/expire denial) and rules tests
(granted-only reads, withdrawal/expire denial, client write denial) — see
`docs/PHASE_04B3_REPORT.md`.
