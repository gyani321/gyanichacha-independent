# QA Test Plan — Combined Stabilization Sprint (5B.1C-E)

**Date:** 2026-12-12 · **Version:** 0.11.0 · **Project:** `demo-gyanichacha` (emulator only)

## 1. Scope

| Layer                                            | Suites                                                                                                                                                                        |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (Vitest, node)                              | `tests/config`, `tests/themes`, `tests/i18n`, `tests/preview` — resolver matrix, nav filtering, permission parity, loader guard, i18n parity, themes/config                   |
| Firebase integration (Vitest + emulators:exec)   | 11 files / 94 tests: rules (Firestore 19, Storage 9, consent 7), callables (auth 7, provisioning 10, onboarding 8, dashboard 6, admin 9, curriculum 10, functions 3, guard 6) |
| Browser drives (Playwright-core + system Chrome) | `scripts/auth-check.mjs`, `onboarding-check.mjs`, `dashboard-check.mjs`, `parent-check.mjs`, `admin-check.mjs`, `curriculum-check.mjs`, `overflow-check.mjs`                  |
| Persistence drill                                | `firebase:doctor`, `admin:doctor`, client sign-in, Admin SDK record read                                                                                                      |

## 2. Environment rules

- Persistent suite backed up (`firebase:backup`) and **stopped** before isolated
  `test:firebase`; the port guard refuses otherwise. Isolated suites never import/export
  `D:\GyaniChacha\emulator-data`.
- All identities synthetic (`@example.test` / emulator REST). Live project
  `gyanichacha-913e9` is refused by every script; no cloud calls are made.
- Runs are sequential (no parallel heavy suites) to avoid the cold-start contention
  documented in KNOWN_ISSUES #38.
- Global setup waits for `healthCheck` and warms all exported callables before tests
  (`tests/firebase/global-setup.ts`); the shared callable helper bounds each attempt
  (60s) with one transport-only retry (`tests/firebase/callable-helper.ts`).

## 3. Entry/exit criteria

- Entry: lint + typecheck clean; unit suite green.
- Exit (sprint): unit, full Firebase suite (two consecutive runs targeted), browser drives,
  overflow, production build, persistence re-verification — each reported with exact counts.
- A result is recorded PASS/FAIL/BLOCKED/NOT TESTED exactly as observed; timeouts are never
  reported as passes.
