# Phase 4B.2 Report — Authentication System

**Date:** 2026-12-11
**Status:** Complete (emulator-first). Cloud account creation remains disabled in the app.
No deployments, no cloud accounts, no Firestore profiles/roles. Phase 4B.3 not started.

## 1. Executive summary

Implemented functional bilingual (EN/HI) Firebase Authentication — email/password registration
and login, Google sign-in, email verification with resend cooldown, password reset, logout,
remember-me persistence, and safe localized errors — tested end-to-end against the local Auth
Emulator. Registration is gated by an adult synthetic-test-account declaration; minors see an
honest guardian-coming-soon panel with no data collected. See `docs/AUTHENTICATION.md`.

## 2. What was implemented

- **Service** (`src/services/auth/`): register (optional display name + verification send),
  login, Google popup sign-in, verification resend/refresh, generic password reset, logout,
  auth-state subscription, remember-me persistence (`browserLocalPersistence` vs
  `browserSessionPersistence`). Safe error taxonomy (`auth-errors.ts`): credential failures
  collapse to one generic category; reset resolves generically for unknown emails.
- **Context** (`AuthProvider`/`useAuth`): initializing/unauthenticated/authenticated/
  verification-required/error states, 60s resend cooldown, clean unsubscribe, no protected
  content flash. Mounted in `(public)` + `(auth)` layouts only.
- **Pages** (EN+HI, `(auth)` group with logo/mascot panel): `/login`, `/register`,
  `/forgot-password`, `/verify-email`, `/account`. Header and mobile-nav placeholders replaced
  with live sign-in/account links. Forms: show/hide password, confirm password, remember-me,
  Google button, loading/error states, labelled fields with described-by hints/errors.
- **Eligibility gate:** adult test-account confirmation required before email registration and
  Google; minor choice shows guardian coming-soon panel. Not proof of age; no child data
  collected; no fake consent.
- **Cloud restriction:** credential operations refuse outside emulator mode
  (`cloud-auth-disabled`), verified live in cloud-dev (no account created). Direct-API bypass
  caveat documented in `AUTHENTICATION.md`/`SECURITY.md`.

## 3. Validation results (2026-12-11)

| Check                                           | Result                                                                                                                                                                                 |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                  | Passed                                                                                                                                                                                 |
| `npm run typecheck`                             | Passed (root + Functions)                                                                                                                                                              |
| `npm run test`                                  | Passed — 76 tests (71 prior + 5 auth error/policy)                                                                                                                                     |
| `npm run test:firebase:run`                     | Passed — 44 tests (37 prior + 7 Auth Emulator integration)                                                                                                                             |
| `npm run build`                                 | Passed (auth routes static EN/HI)                                                                                                                                                      |
| Browser drive `scripts/auth-check.mjs`          | **15/15** — register, verify via emulator link, resend cooldown, account, persistence, logout/guard, wrong-password generic, login, Google popup, forgot generic, mobile/HI overflow 0 |
| Cloud refusal `scripts/cloud-auth-check.mjs`    | Passed — notice + refusal, still on login                                                                                                                                              |
| Auth overflow `scripts/auth-overflow-check.mjs` | 21/21 (7 routes × 320/390/1280), no overflow                                                                                                                                           |
| Screenshots                                     | `docs/screenshots/phase4b2/` (8 images)                                                                                                                                                |

No real emails were sent (emulator action links only); no Analytics initialized.

## 4. Limitations and pending actions

- Client-side eligibility cannot prevent direct Firebase Auth API sign-ups if cloud providers
  are enabled — public launch needs reviewed server/App Check controls.
- No Firestore profile/provisioning, roles, or consent records yet (later Phase 4 modules);
  account page is temporary and profile-free by design.
- Owner/Console actions before cloud testing: enable email/password + Google providers in the
  live project, approve rules/index deployment, choose App Check, decide Admin ADC approach.
- Guardian consent/minor onboarding is Phase 4B.3 (legal review required); not started here.
