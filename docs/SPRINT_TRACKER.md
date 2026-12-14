# Combined Stabilization Sprint Tracker — 5B.1C + 5B.1D + 5B.1E

**Started:** 2026-12-12 · **Baseline:** `d09a7a4` (5B.1B committed by owner), lint/typecheck ✓,
unit 93/93, emulator 92/94 (2 timeouts, KNOWN_ISSUES #38), build ✓.

| ID    | Task                                                                                                                  | Status                                                     |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| C1    | Centralized typed account destination resolver                                                                        | Verified                                                   |
| C2    | Complete auth journeys (login/register/verify/reset/logout/session)                                                   | Implemented (browser re-verify in 5B.1E)                   |
| C3    | Role-aware account page (no staff provisioning CTAs)                                                                  | Implemented                                                |
| C4    | Header/navigation consistency + discoverable dashboard entry                                                          | Implemented                                                |
| C5    | Permission-filtered admin nav; admin login routing; denied states with recovery                                       | Implemented                                                |
| C6    | Staff guard conflicts (onboarding/dashboard/profile consent loops)                                                    | Implemented                                                |
| C7    | Phase C checkpoint: targeted tests + `PHASE_05B1C_REPORT.md`                                                          | Verified (unit 111/111, lint, typecheck)                   |
| D1–D2 | Interaction inventory + interaction contract sweep                                                                    | Implemented                                                |
| D3    | F-01 `useAdminLoader` refetch loop + regression test                                                                  | Verified (unit guard tests; browser count in 5B.1E)        |
| D4    | F-08 parent dashboard error/retry states                                                                              | Implemented                                                |
| D5    | F-11 verify-email error states                                                                                        | Implemented                                                |
| D6    | F-15 admin retry states; consistent UI states                                                                         | Implemented                                                |
| D7    | F-09 EN/HI obsolete-copy removal (parity preserved)                                                                   | Implemented                                                |
| D8    | Curriculum CRUD usability verification                                                                                | Verified in 5B.1E                                          |
| D9    | F-12 responsive navigation/accessibility                                                                              | Implemented                                                |
| D10   | F-14 version/metadata consistency; F-13 documented                                                                    | Implemented (0.11.0, ADR-034)                              |
| D11   | Phase D checkpoint: `PHASE_05B1D_REPORT.md`                                                                           | Verified (unit 114/114, lint, typecheck)                   |
| E1    | Safe testing environment (disk, processes, project lock, backup)                                                      | Verified                                                   |
| E2    | Firebase timeout investigation + hardening                                                                            | Verified (warmer + helper; 94/94 ×2)                       |
| E3    | Unit suite + new regression coverage                                                                                  | Verified (114/114)                                         |
| E4    | Full Firebase integration suite (aim: reproducible success)                                                           | Verified (94/94 twice consecutively)                       |
| E5    | Browser journeys (Playwright drives)                                                                                  | Verified (57 checks + 84 overflow)                         |
| E6    | Interaction regression record                                                                                         | Verified (`QA_TEST_RESULTS.md`)                            |
| E7    | Persistence re-verification                                                                                           | Verified (import + login + record)                         |
| E8–E9 | Final verification + security regression review                                                                       | Verified (lint/typecheck/build; zero rules/functions diff) |
| E10   | Final reports (`PHASE_05B1E_REPORT`, `QA_TEST_PLAN`, `QA_TEST_RESULTS`, `BUG_TRACKER`, `STABILIZATION_SPRINT_REPORT`) | Implemented                                                |

**Checkpoint rule:** after each phase, update this file, `docs/HANDOVER.md`, and `docs/PROGRESS.md`
before continuing.
