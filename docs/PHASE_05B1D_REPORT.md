# Phase 5B.1D — Complete Interaction and UI Stabilization

**Date:** 2026-12-12
**Status:** Implemented; targeted checks pass (browser regression evidence in Phase 5B.1E)
**Findings addressed:** F-01, F-08, F-09, F-11, F-12, F-14, F-15; F-13 documented (ADR-034)

## D3/F-01 — Admin overview refetch loop

`useAdminLoader` (`src/components/admin/admin-views.tsx`) was rewritten:

- The loader identity lives in a ref (updated in an effect), so inline loaders recreated per render
  no longer retrigger the effect — the loop is structurally gone.
- Loads run once per mount; explicit `reload()` is used for retry/after mutations.
- Stale responses cannot commit: `createLatestRequestGuard()` (extracted to
  `src/components/admin/latest-request-guard.ts`) sequences requests, drops superseded results and
  invalidates on unmount.
- Regression coverage: `tests/config/admin-loader.test.ts` (3 tests — newest-wins, unmount
  invalidation, slow-stale vs fast-fresh race). Browser-level request counting is part of the
  Phase 5B.1E admin drive.

## D4/F-08 — Parent dashboard error handling

`parent-dashboard.tsx` now tracks an explicit `loadFailed` state: a failed initial fetch renders an
error alert with **Retry** (and Back to account) instead of an endless skeleton; failures are never
shown as an empty family. `permission-denied` keeps its distinct parent-only panel. Loads are
sequence-guarded so stale responses cannot overwrite newer state, and auth `error` attempts the
load (surfacing the retryable panel) instead of redirect-looping to login.

## D5/F-11 — Verify-email errors

`verify-view.tsx`: auth-state `error` now renders a visible error panel with Retry (reload) and
Back to sign in, replacing the indefinite "redirecting" message. Verified/expired/invalid link
flows themselves are unchanged (Firebase Auth hosted actions in the emulator); resend cooldown and
check-now behaviour preserved.

## D6/F-15 — Retry states across admin views

Retry actions added to: admin overview (via loader `reload`), users directory, audit logs, and all
five curriculum managers (boards/classes/streams/subjects/curricula) in `curriculum-views.tsx`.
F-15 is therefore resolved in this sprint, not merely referenced.

## D7/F-09 — EN/HI copy corrections (parity maintained)

Corrected obsolete statements in both dictionaries:

- `home.faq` parent answer — parent accounts/consent **do** exist in the development build
  (synthetic verification noted honestly).
- `home.features` dashboard body — authenticated dashboard exists (matched board/class/theme).
- `auth.eligibility.guardianTitle/Body` — guardian-managed onboarding is available via the parent
  dashboard (synthetic verification labelled).
- `auth.onboarding.dashboardLater` — dashboard is ready after completion (key retained).
- `auth.onboarding.resumableHint` — progress saves to the account, not "this device".
- `common.soonHint` — removed (unused, obsolete).
- `auth.account` student body/onboarding card — corrected in 5B.1C.

Legitimate future copy retained: lesson/content availability, chapters/topics, assessments,
gamification, competitive programs, premium — all clearly marked planned/coming-soon. New keys
added in both locales for every state above; `tests/i18n/messages.test.ts` parity passes as part of
the 114-test unit run.

## D8 — Curriculum CRUD usability

No behavioural changes were needed: create/read/update/archive/restore, duplicate rejection,
immutable codes, search/filters, relationship and dependency guards, and audit generation were
already implemented (Phase 5B) with integration coverage. Re-verified in Phase 5B.1E
(curriculum integration file + browser drive). No publishing workflow was added.

## D9/F-12 — Responsive navigation & accessibility

- Mobile public nav: Tab focus trap inside the panel, body scroll-lock while open, Escape closes
  and returns focus to the menu button (initial focus unchanged).
- Admin mobile drawer: Escape-to-close with focus return to the menu button, initial focus into
  the drawer, `aria-controls` wiring.
- Collapsed admin sidebar links carry `aria-label`s (done in 5B.1C).
- Branding/themes untouched; no React Bits/Motion introduced.

## D10/F-14 + F-13

- Version aligned to **0.11.0** (root + `functions/package.json`, `docs/CHANGELOG.md` entry).
  Previously both manifests said stale `0.1.0` while the changelog said `0.10.0`.
- F-13 decided and documented in **ADR-034**: Firestore rules keep the legacy `admin` claim;
  privileged operations remain callable-only with server-side role rechecks. No rule broadening.

## D1/D2 — Interaction contract sweep

Source sweep found no empty `onClick` handlers, no `href="#"`, and no dead landing links (all
landing CTAs target `/#…` anchors, `/preview`, or `/preview/class/[grade]`). Coming-soon badges
remain only on genuinely future modules (admin chapters/videos/notes/questions/review/import/
settings, competitive-exam programs, footer pending items) — rendered as non-link disabled text.
One stale code comment in `eligibility-gate.tsx` was corrected. Full per-control browser evidence
is recorded in Phase 5B.1E (`QA_TEST_RESULTS.md`).

## Evidence

- `npm run lint` ✓ · `npm run typecheck` ✓
- `npm run test` ✓ — **114 tests passed** (111 after 5B.1C + 3 admin-loader guard tests)
- Browser interaction regression: Phase 5B.1E drives (auth/parent/dashboard/admin/curriculum).
