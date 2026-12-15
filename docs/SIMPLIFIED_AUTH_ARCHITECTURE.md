# Simplified Authentication Architecture (Phase 5J.5)

Supersedes the eligibility-gate design described in `docs/AUTHENTICATION.md`
(where they conflict after 2026-12-15, this document + code win; the older
doc is retained as history and flagged below).

## Principles

1. **One Auth system, one adult path.** Firebase Auth identity per adult;
   roles live in Firestore `users/{uid}` + mirrored claim, server-assigned.
2. **Ask age once.** A single signup checkbox ("18 or older, my own account")
   is the only eligibility question. It is a self-declaration, recorded
   server-side at provisioning — never presented as verification.
3. **Provisioning is automatic and trusted.** Verified adult learners are
   provisioned by the server on first verified sign-in; users never pick
   account types. Parent provisioning UI is deferred (machinery retained).
4. **Catalogue-driven onboarding.** Board/class/stream options come from
   Firestore via a bounded trusted callable; the server re-validates
   associations on every write. No hardcoded academic defaults in the wizard.

## Flow

```text
Register (name?, email, password, adult checkbox) ──► Auth user (unverified)
        │  verification email (failure surfaced, resend on /verify-email)
Verify ─┴─► check again ─► home-service: getMyAccount
              ├─ awaiting-backend-provisioning (cloud, no membership) ─► /account awaiting panel
              ├─ not-provisioned + adult intent + not contributor
              │     ─► requestAccountProvisioning(adult-learner, adultConfirmed:true)
              │        (idempotent, type-locked, claim-converging, audited)
              └─ provisioned ─► onboarding incomplete ? /onboarding : /dashboard
Onboarding: getOnboardingCatalogue ─► Step 1 board/class(+stream iff configured)
            ─► Step 2 languages ─► completeOnboarding ─► /dashboard
```

Session hints (`sessionStorage`, navigation only, never authorization):
`gyani.adultConfirmed=1` (set by the signup checkbox; consumed/cleared on
provisioning), `gyani.signupPurpose=contributor` (set by the
Become-a-contributor register link; suppresses auto-provisioning so
contributor approval — which refuses provisioned roles — can still run).
Legacy `gyani.accountIntent` is cleared on setup for migration tolerance.

## Server invariants (unchanged unless noted)

- `assertBackendAccountAccess` on every account/onboarding callable
  (emulator pass; cloud requires staging flag/project pin/active
  `stagingTesters/{uid}` re-read). `getMyAccount` soft-reports the awaiting
  state instead of throwing.
- NEW provisioning requires `adultConfirmed === true`; existing documents
  return unchanged (no conversion/escalation) and re-assert the stored-role
  claim for student/parent.
- Minors have no Auth identities. Guardian consent state machine, rules
  helpers, per-call effective access, synthetic-fixture emulator gate, and
  Spark route hard-deny for guardian ops are all retained verbatim.
- Staff/contributor elevation remains server-only (bootstrap/approval).

## Catalogue validation

`getOnboardingCatalogue` (boards ≤50, gradeConfigs ≤100, streams ≤50,
archived excluded). When non-empty, save/complete/update enforce:
board ∈ catalogue, grade configured for board, stream ∈ configured
streamIds (required iff configured). When completely empty, legacy config
lists apply (fresh-fixture fallback). All reads are equality-free bounded
collection scans — Spark-safe without composite indexes.
