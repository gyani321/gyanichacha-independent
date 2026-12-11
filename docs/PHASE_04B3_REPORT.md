# Phase 4B.3 Report — Parent Accounts, Age Eligibility and Consent

**Date:** 2026-12-11
**Status:** Complete (emulator-only). No real guardian verification, no legal compliance
claimed, nothing deployed, Phase 4B.4 not started.

## 1. Executive summary

Implemented secure server-side account provisioning, parent/guardian accounts, guardian-managed
learner profiles, and a consent state machine — all against the Firebase emulators with
synthetic data only. Real minor registration remains disabled; synthetic guardian verification
is a backend-guarded emulator fixture and is **not** legal parental consent.

## 2. What was implemented

- **Account types:** independent adult learner (`users` role `student`), parent/guardian
  (`users` role `parent`, many learner links), guardian-managed learner profile (independent
  profile ID, no Auth identity). No independent minor authentication. No self-assigned
  admin/teacher/reviewer privileges. Age is never inferred from grade/board/exam/Google data.
- **Callables** (`functions/src/modules/accounts/provisioning.ts`, Admin SDK, emulator-guarded):
  `requestAccountProvisioning` (idempotent by UID, verified email required, strict schemas,
  server-set claims), `getMyAccount`, `createGuardianLearnerProfile` (deterministic learner ID
  from parent+idempotency key; atomic profile/link/consent/audit), `syntheticVerifyGuardian`
  (emulator fixture; no client verified flag), `grant/decline/withdrawLearnerConsent`,
  `getGuardianDashboard` (server-computed effective access, parent-scoped).
- **Consent machine:** `pending_verification → pending_consent → granted`, decline from
  pending states, withdraw/expire terminal; append-only history, audit logs, 365-day dev
  expiry. Pending/declined/withdrawn/expired never grant access (callables + rules).
- **Rules (local only, not deployed):** `hasActiveParentLink` now requires a granted,
  unexpired `consent_{studentId}` in addition to an active link. Client writes to roles,
  links, consents, profiles and verification remain denied.
- **UI (EN+HI):** eligibility extended to adult-learner / parent-guardian / minor→guardian-managed;
  `/account` provisioning panel; `/parent` dashboard foundation (add fictional learner,
  synthetic verify, grant/decline/withdraw, effective-access display), all labelled synthetic.

## 3. Validation results (2026-12-11)

| Check                                             | Result                                                                                                                                         |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                    | Passed                                                                                                                                         |
| `npm run typecheck`                               | Passed (root + Functions)                                                                                                                      |
| `npm run test`                                    | Passed — 83 tests (76 prior + 5 consent state-machine + 2 emulator-guard)                                                                      |
| `npm run test:firebase:run`                       | Passed — 60 tests (44 prior + 10 provisioning integration + 6 consent rules)                                                                   |
| `npm run build`                                   | Passed                                                                                                                                         |
| Browser parent drive (`scripts/parent-check.mjs`) | **9/9** — register-as-parent → verify → provision → learner → synthetic verify → grant (authorized) → withdraw (denied) → mobile/HI overflow 0 |
| Screenshots                                       | `docs/screenshots/phase4b3/` (6 images)                                                                                                        |

Covered by tests: authorized adult + parent provisioning, duplicate prevention (incl.
type-escalation re-request), unauthenticated rejection, unverified-email rejection,
privilege-field injection rejection, unrelated-parent isolation, pending-consent denial,
grant authorization, declined/withdrawn/expired denial (callables + rules), synthetic
verification emulator-only guard (backend enforcement + unit tests: demo+signals allowed,
live project refused even with emulator-like signals).

## 4. Limitations and owner decisions required

1. **Real guardian verification method** — must be selected and legally reviewed before any
   real minor onboarding (no DOB/ID documents collected in this phase by design).
2. **Production provisioning deployment** — functions/rules deployment, ADC credentials,
   App Check, session revocation on withdrawal, cached-data purging, deletion/retention.
3. **Cloud testing approval** — cloud auth/provider enablement remains off; all provisioning
   callables refuse outside the demo emulator by backend guard.
4. Consent notice text/versioning for production (current `dev-2026-12-11` is a dev marker).
