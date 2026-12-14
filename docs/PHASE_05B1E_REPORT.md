# Phase 5B.1E — Complete Integration Testing and Test Hardening

**Date:** 2026-12-12
**Status:** Complete. **Full Firebase suite: two consecutive 94/94 runs.** Browser drives all pass.
**Reports:** `docs/QA_TEST_PLAN.md`, `docs/QA_TEST_RESULTS.md`, `docs/BUG_TRACKER.md`,
`docs/STABILIZATION_SPRINT_REPORT.md`.

## E1. Safe environment

Disk C 62.3 GB / D 39.2 GB free. Persistent suite backed up
(`2026-12-12T07-34-59-970Z-sprint-5b1cde-pretests-manual`), then stopped; isolated
`test:firebase` ran in-memory only (port guard verified). All traffic locked to
`demo-gyanichacha`; no live-project access occurred.

## E2. Timeout investigation (KNOWN_ISSUES #38)

Root cause, measured rather than assumed:

- First-hit callable latency from the client SDK: `getMyAccount` 16.9s,
  `getAdminContext` 8.2s, `getOnboardingState` 11.4s (per-function worker cold starts on
  this Windows/emulator setup), with intermittent `Failed to load function` on concurrent
  first use. Warm executions take 5–900ms.
- Consequences pre-hardening: 30s-default tests timed out on cold first hits; one
  curriculum concurrent-create test cascade-failed because its fixture board was never created.
- Post-hardening run 1 still failed 8 curriculum tests: my first helper draft bounded attempts
  at 30s, aborting the parallel concurrent-create call. Fixed to 60s bounded attempts.

Hardening applied (no skipped tests, no weakened assertions, no blanket timeout raises):

1. `tests/firebase/global-setup.ts` — waits for `healthCheck`, then warms **every exported
   callable** (44/44 in the final run) with one unauthenticated request each, converting
   in-test cold starts into deterministic setup time.
2. `tests/firebase/callable-helper.ts` — shared helper for the five fetch-based integration
   files: 60s `AbortSignal` per attempt (no hanging promises), exactly one retry **only** for
   transport failures (rejection/timeout/non-JSON 5xx), never for application error statuses.
3. Measured per-test timeouts only: onboarding consent test 30s → 120s (measured 27.9s pass /
   30.1s fail; siblings already 120s+); curriculum permission-boundary tests → 120s (run-1
   cold starts >30s; siblings already 120–180s). `hookTimeout` 30s → 60s (setup registers and
   signs in multiple synthetic users).

Results: run B **94/94 (351s)**, run C **94/94 (490s)** — two consecutive full-suite successes.

## E3. Unit tests

**114/114 passed.** New coverage this sprint: resolver destination matrix + open-redirect
rejection + intended-path authorization + server permission parity (18 tests), permission-aware
navigation visibility, latest-request guard stale-response behaviour (3 tests). Existing
i18n parity, themes, config suites unchanged and green.

## E5/E6. Browser journeys executed

auth-check 15/15 · onboarding-check 4/4 · dashboard-check 14/14 · parent-check 9/9 ·
admin-check 8/8 · curriculum-check 7/7 · overflow 84/84 NO OVERFLOW. Details and honest
NOT TESTED items (standalone editor/reviewer browser drives; interactive Ctrl+C export) are in
`docs/QA_TEST_RESULTS.md`. Two drive scripts were hardened from fixed sleeps to state-based
waits (`auth-check.mjs`, `dashboard-check.mjs`); one app change resulted from evidence
(BUG-14 bounded login resolver).

## E7. Persistence

Re-verified after all test runs: restart imported `current/`, `admin:doctor` READY, client
sign-in with the persisted super-admin succeeded (same UID/claim), `boards/drill_board_5b1b`
preserved, manual snapshots intact (isolation proven — test runs wrote nothing persistent).

## E8/E9. Final verification & security review

Lint ✓ · typecheck ✓ · unit 114/114 ✓ · Firebase 94/94 ×2 ✓ · browser drives ✓ · build ✓.
`git diff` contains **no changes** to `firestore.rules`, `storage.rules`, `functions/src/**`, or
Firebase client config (only `functions/package.json` version). Secret scan of the diff found
nothing. No cloud mutation, deployment, billing, or commit was performed.
