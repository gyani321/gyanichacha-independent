# Phase 5B.1C — Systematic Authentication and Navigation

**Date:** 2026-12-12
**Status:** Implemented; targeted checks pass (browser journeys re-verified in Phase 5B.1E)
**Findings addressed:** F-03, F-04, F-05, applicable parts of F-10

## 1. Centralized resolver (C1)

New pure module `src/lib/auth/resolve-home.ts`:

- `resolveHome(input)` — strongly typed decision (`redirect` with path+reason, or recoverable
  `error`). Priority: unauthenticated → auth error → unverified → account unavailable → blocked →
  unprovisioned → staff → parent → student onboarding state. Backend-unavailable is deliberately
  distinct from "unprovisioned".
- `sanitizeReturnPath()` — rejects absolute/protocol-relative/backslash/non-app URLs (open-redirect
  prevention), strips `/en|/hi` prefixes, allowlists protected app paths.
- `adminLandingPath()` + `canAccessAdminPath()` — permission-driven staff landings
  (overview vs `/admin/boards`) and return-destination authorization.
- `permissionsForRoleLocal()` — presentation-only mirror of the server matrix, parity-tested
  against `functions/src/modules/admin/permissions.ts`. The server remains authoritative.

New client helper `src/services/accounts/home-service.ts` (`resolveSignedInDestination`,
`signedInHomePath`): loads authoritative state via `getMyAccount` (+ `getAdminContext` for staff,
`getOnboardingState` for students) and delegates to the pure resolver. No role is ever inferred
from email, URL or storage.

## 2. Journeys wired through the resolver (C2)

- `login-form.tsx` (email + Google): verified users route via `signedInHomePath(afterLoginPath)`;
  unverified → `/verify-email`. The admin login's `afterLoginPath="/admin"` is now only honoured
  when the resolver authorizes it — students/parents signing in at `/admin/login` land on their
  own home, editors on `/admin/boards`.
- `register-form.tsx` (Google): verified → resolver; email registration unchanged
  (→ `/verify-email`, then account provisioning).
- Return destinations are preserved only when authorized for the account category (admin segment
  permissions, student onboarding state, parent areas); otherwise the category home wins, which
  also prevents dashboard↔onboarding loops.

## 3. Account page (C3)

`account-provisioning.tsx` is now role-aware:

- **Staff** (`super-admin`/`admin`/`editor`/`reviewer`): shows actual role + "Open admin workspace"
  (permission-correct landing). No provisioning buttons, no onboarding/dashboard links.
- **Blocked** (`accountStatus !== "active"`): access-denied panel explaining status is
  administrator-controlled.
- **Backend unavailable** (`reason: "unavailable"`): recoverable error with Retry — not account-type
  selection.
- **Parent**: parent dashboard primary, onboarding secondary. **Student**: onboarding + dashboard.

`account-view.tsx`: auth-state `error` now renders a recoverable panel (Retry/Back home) instead of
redirecting to `/login` (loop prevention); the obsolete "onboarding coming soon" card was removed.
New EN/HI keys added under `auth.account` (`provisionedStaffBody`, `openAdminWorkspace`,
`blockedTitle/Body`, `accountUnavailableTitle/Body`, `retry`); `provisionedStudentBody` corrected
(onboarding exists today).

## 4. Header/navigation (C4)

- Desktop + mobile auth links: signed-in users see a single primary **Account** link (the role-aware
  account page is the discoverable hub); signed-out users see Sign in + Start learning. Previously
  both links pointed at `/account` when signed in.
- Admin discoverability: account page staff panel → admin workspace. No admin links are exposed to
  students/parents in public chrome.

## 5. Admin permissions & guards (C5)

- Navigation model extracted to `src/config/admin-navigation.ts`; `visibleAdminNavItems(permissions)`
  filters Overview (`admin.overview`), Users (`users.read`), Audit (`audit.read`) and curriculum
  pages (`content.read`). Editor/reviewer never see unauthorized items (F-04).
- Unauthenticated admin visits redirect to localized `/admin/login` (was `/login`) (F-05).
- Editor/reviewer landing on `/admin` are redirected to `/admin/boards`.
- Denied states distinguish **permission-denied** vs **backend-unavailable**: the latter offers
  Retry; both offer Open account + Sign out. Verification panel gained Sign out.
- Collapsed sidebar links now carry `aria-label`s (F-12 support, completed in 5B.1D).

## 6. Guard conflicts (C6, F-10)

- **Onboarding wizard**: staff accounts are detected at boot (`getMyAccount` + `isStaffRole`) and
  shown a staff-specific blocked state with an admin-workspace link — no guardian-consent copy.
- **Profile settings**: same staff detection and messaging.
- **Personalized dashboard**: `forbidden`, `consent-required`, and `blocked-account` are now
  distinct states with accurate copy/CTAs (staff are sent to their account page, not consent flows).
- **Empty/invalid learner IDs**: dashboard/profile now normalize blank `?learnerId=` to "self"
  instead of passing an empty ID to callables. Server-side learner isolation and consent checks are
  unchanged.

## 7. Evidence

- `npm run lint` ✓ · `npm run typecheck` ✓
- `npm run test` ✓ — **111 tests passed** (93 baseline + 18 new in
  `tests/config/resolve-home.test.ts`: destination matrix, open-redirect rejection, intended-path
  authorization, permission parity with the server matrix, nav filtering).
- No Firestore rules, callable authorization, or permission matrix semantics changed.

## 8. Unresolved / carried forward

- Browser journey re-verification (login routing per role, redirects) is executed in Phase 5B.1E
  with the persistent emulator suite and recorded in `QA_TEST_RESULTS.md`.
- F-01/F-08/F-09/F-11/F-12/F-14/F-15 are Phase 5B.1D scope.
