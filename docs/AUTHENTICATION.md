# Authentication (Phase 4B.2)

> **Phase 5J.5 update (2026-12-15):** registration/login/onboarding were simplified —
> see `docs/SIMPLIFIED_AUTH_ARCHITECTURE.md` and `docs/PHASE_05J5_REPORT.md`. The
> eligibility gate, confirm-password, account-type provisioning step, and 5-step wizard
> described below are superseded (single adult checkbox, automatic provisioning,
> 2-step catalogue onboarding). Kept as historical record.

**Status:** Implemented and emulator-verified (2026-12-11). Email/password + Google sign-in,
email verification, password reset, logout, session persistence, bilingual UI (EN/HI).
**Cloud account creation is unavailable through the app** until the owner explicitly approves
cloud testing. No Firestore profiles, roles or consent records are created in this phase.

## 1. Routes

All routes exist in English and Hindi (`/[locale]/…`):

| Route              | Purpose                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `/login`           | Email/password sign-in, Google sign-in, remember-me, forgot-password link                                                        |
| `/register`        | Eligibility step, then email/password registration (optional display name) or Google                                             |
| `/forgot-password` | Generic reset confirmation (anti-enumeration)                                                                                    |
| `/verify-email`    | Verification status, resend (60s cooldown), refresh, sign out                                                                    |
| `/account`         | Temporary signed-in summary (display name, email, verification, provider), logout; unauthenticated visitors redirect to `/login` |

The site header and mobile menu “Sign in” / “Start learning” placeholders now link to these
routes (signed-in users are offered `/account` instead). Auth pages use a focused layout
(`(auth)` group): logo, language switcher, form card, and a mascot/illustration panel on
large screens.

## 2. Architecture

- **Service:** `src/services/auth/` — `auth-service.ts` (operations),
  `auth-state.ts` (raw subscription), `auth-errors.ts` (safe category mapping + password
  policy). Reuses the single lazy Firebase client init (`src/lib/firebase/client.ts`);
  in emulator mode it connects once to the Auth/Firestore/Storage/Functions emulators.
- **Context:** `src/components/auth/auth-provider.tsx` (`AuthProvider` + `useAuth`), mounted
  in the `(public)` and `(auth)` layouts only (previews unaffected). States:
  `initializing → unauthenticated | authenticated | verification-required | error`
  (`onboarding-required` is reserved for Phase 4B.3; no profiles exist yet, so it is never
  produced in 4B.2). The listener is unsubscribed on unmount. Guards render a loading state
  while `initializing`, so protected content never flashes and SSR/first paint agree.
- **Persistence:** Firebase SDK-managed only. “Remember me” selects
  `browserLocalPersistence` vs `browserSessionPersistence` via `setPersistence` before
  sign-in. Passwords/tokens are never written to localStorage or Firestore manually.
- **Errors:** Firebase codes are mapped to stable categories (`auth-errors.ts`) and rendered
  from localized copy. Credential failures collapse to one generic message; password reset
  resolves generically for unknown addresses (anti-enumeration). Popup cancellation is
  silent; disabled accounts, network failures, rate limits and provider conflicts each map
  to their own safe message.

## 3. Eligibility (development phase only)

Before registration or first-time Google account creation the user must choose:

- **Adult (18+)** — continue with a **synthetic adult test account** (emulator only). This is a
  self-declaration, **not verified proof of age**; nothing is inferred from grade, exam
  category or Google profile, and the choice is not persisted as identity data.
- **Under 18** — shows the guardian-onboarding coming-soon panel. No child information is
  collected and no consent is faked. Real guardian consent/accounts are Phase 4B.3.

> **Limitation:** client-side gating cannot prevent direct Firebase Auth API sign-ups.
> Public launch requires additional reviewed controls (e.g. App Check enforcement, server-side
> account provisioning, provider restrictions) — see `docs/SECURITY.md` §4.

## 4. Environment behaviour

| Mode                            | Behaviour                                                                                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Emulator (`dev:local`, default) | Full flows enabled against `demo-gyanichacha`. Verification/reset “emails” are action links in the Emulator UI (Auth ▸ email action links); no real mail is sent. |
| Cloud-dev (`dev:cloud`)         | All credential operations refuse in the service layer with `cloud-auth-disabled`; pages show the disabled notice. No cloud accounts are created through the app.  |
| Production (future)             | Requires owner-approved cloud testing/deployment decisions first.                                                                                                 |

## 5. Security notes

- No Firestore documents, profiles, roles or claims are created during registration.
- Route guards are UX only; they expose nothing beyond the signed-in user's own Auth profile
  fields, and backend authorization must never rely on them.
- Password policy: minimum 8 characters client-side (Firebase minimum is 6; the stricter
  client policy is a UX guardrail, the server remains authoritative).
- Verification resend is cooldown-limited (60s, provider-side) in addition to Firebase limits.
- Analytics remains disabled; App Check remains a no-op without a configured site key.

## 6. Testing evidence (2026-12-11)

- Unit: error mapping + password policy + email plausibility (`tests/config/auth-errors.test.ts`),
  i18n parity incl. the new `auth` namespace.
- Firebase integration (`tests/firebase/auth.integration.test.ts`, Auth Emulator): register,
  duplicate rejection, weak/invalid input, wrong-credential rejection, verification action-code
  flow, reset request, sign-out — no real emails sent.
- Browser drive (`scripts/auth-check.mjs`, 15/15): register → verify (emulator link) → account,
  persistence across reload, logout + guard redirect, wrong-password generic error, login,
  Google popup emulator flow, forgot-password generic confirmation, mobile/HI overflow = 0.
- Cloud refusal (`scripts/cloud-auth-check.mjs`): notice shown, submit refused, no account created.
- Overflow: 21/21 route×width checks (`scripts/auth-overflow-check.mjs`).
- Screenshots: `docs/screenshots/phase4b2/`.

## 7. Pending owner / Console actions

1. Enable/confirm Google provider + email/password provider in the **cloud** project when cloud
   testing is approved (expected action links, authorized domains already include localhost).
2. Approve deploying Firestore rules/indexes (still not deployed).
3. Decide App Check provider/enforcement before any public sign-up.
4. Phase 4B.3: guardian consent + minor onboarding design (legal review required).
