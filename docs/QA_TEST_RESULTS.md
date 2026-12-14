# QA Test Results — Combined Stabilization Sprint (5B.1C-E)

**Date:** 2026-12-12 · **Version:** 0.11.0 · **Environment:** Windows 11, Node 24, Java 22,
`firebase-tools` 15.39.0, demo project `demo-gyanichacha`, dev server `http://localhost:3001`.
Exact logs were captured to temp files during the session (`gc-*.log`); counts below are from
those runs.

## 1. Automated suites

| Suite                                          | Command                 | Result                | Evidence                                                                                                  |
| ---------------------------------------------- | ----------------------- | --------------------- | --------------------------------------------------------------------------------------------------------- |
| Lint                                           | `npm run lint`          | **PASS**              | ESLint clean (final run)                                                                                  |
| Typecheck                                      | `npm run typecheck`     | **PASS**              | Root + Functions strict TS                                                                                |
| Unit                                           | `npm run test`          | **PASS 114/114**      | 12 files; +18 resolver/nav, +3 loader-guard tests this sprint                                             |
| Firebase full run A (post-hardening attempt 1) | `npm run test:firebase` | FAIL 86/94            | 8 curriculum cold-start timeouts cascading from aborted concurrent-create (helper 30s abort) — see BUG-06 |
| Firebase full run B                            | `npm run test:firebase` | **PASS 94/94** (351s) | Warmer 4/4 (path bug), 60s attempts, explicit 120s boundary timeouts                                      |
| Firebase full run C                            | `npm run test:firebase` | **PASS 94/94** (490s) | Warmer 44/44; second consecutive green run                                                                |
| Production build                               | `npm run build`         | **PASS**              | Next.js 16.5.1, 95 static pages                                                                           |

Before/after timing evidence (KNOWN_ISSUES #38): pre-hardening full run 92/94 in 612s with
first-hit callable latency measured at 8–17s (client SDK) and intermittent
`Failed to load function` cold starts. Post-hardening: two consecutive 94/94 runs.

## 2. Browser drives (Playwright, persistent emulator suite)

| Drive             | Script                 | Checks | Result                                                                                                                                                                       |
| ----------------- | ---------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth              | `auth-check.mjs`       | 15     | **PASS 15/15** (run 2; run 1 was 13/15 due to fixed 2.5s waits vs resolver latency — drive hardened to `waitForURL`, app got a bounded 4s resolver with `/account` fallback) |
| Onboarding        | `onboarding-check.mjs` | 4      | **PASS 4/4** (adult Class 11 Future Achievers; guardian Class 2 Little Explorers; EN/HI @320 overflow 0)                                                                     |
| Dashboard/profile | `dashboard-check.mjs`  | 14     | **PASS 14/14** (themes by grade, profile re-theme, guardian flow, withdrawal blocks on refetch — drive wait hardened to state-based)                                         |
| Parent            | `parent-check.mjs`     | 9      | **PASS 9/9** (register→verify→provision→learner→synthetic verify→grant→withdraw; EN/HI mobile overflow 0)                                                                    |
| Admin             | `admin-check.mjs`      | 8      | **PASS 8/8** (bootstrap promote + idempotent, overview, directory without emails, audit, student denial, mobile overflow)                                                    |
| Curriculum        | `curriculum-check.mjs` | 7      | **PASS 7/7** (editor stream create, board/subject/grade-config/curriculum via UI, mobile overflow)                                                                           |
| Overflow          | `overflow-check.mjs`   | 84     | **PASS — NO OVERFLOW** (12 routes × 7 widths × EN/HI)                                                                                                                        |

Role-journey coverage note: editor/reviewer _browser_ landings are covered by unit resolver/nav
tests plus curriculum-drive editor actions and integration permission tests; a dedicated
editor/reviewer browser login drive was **NOT TESTED** as a standalone script (see sprint report).

## 3. Persistence verification (E7)

- Pre-test backup: `2026-12-12T07-34-59-970Z-sprint-5b1cde-pretests-manual` (verified).
- Persistent suite stopped; isolated suites ran without touching persistent data.
- Restart imported `current/`; `admin:doctor` READY; client sign-in as
  `drill.admin@example.test` succeeded (UID `svTHkuyE9mSLwy3J9eFrwUJ6QrYi`, claim
  `role=super-admin`); `boards/drill_board_5b1b` preserved.
- Interactive console `Ctrl+C` export-on-exit: **NOT TESTED** (harness cannot deliver a real
  console Ctrl+C; an external SIGINT experiment in 5B.1B confirmed abrupt termination).
  `firebase:backup` remains the supported fallback.

## 4. Security regression checks (E9)

- `git diff` shows **no changes** to `firestore.rules`, `storage.rules`, `functions/src/**`, or
  Firebase client config. Only `functions/package.json` version changed.
- Diff secret scan: no keys/credentials/exports found.
- Authorization still server-side: integration permission tests (student/admin/reviewer/editor
  boundaries, consent gates, forged-role rejection in provisioning) all pass inside the 94.
- No live-project calls were made (all scripts lock to `demo-gyanichacha`).

## 5. Known limitations carried forward

- First-hit callable cold-start latency (8–17s) on this workstation affects dev UX; login
  navigation is bounded (4s → `/account` hub) so users are never stuck.
- Full Firebase suite takes ~6–8 minutes per run here.
- Screenshots under `docs/screenshots/phase4b2|4b3|4b4|4b5|5b/` were regenerated by the drives.

## 6. Phase 5 CMS addendum (2026-12-12, v0.12.0)

| Suite | Command | Result | Evidence |
| ----- | ------- | ------ | -------- |
| Lint | `npm run lint` | **PASS** (0 warnings) | ESLint clean on final tree |
| Typecheck | `npm run typecheck` | **PASS** | Root + Functions strict TS |
| Unit | `npm run test` | **PASS 142/142** | 14 files |
| Firebase full run A (closure attempt 1) | `npm run test:firebase` | FAIL (environment) | Vitest process crashed `0xC0000409` during global warm-up; no test assertions ran |
| Firebase full run B (closure attempt 2) | `npm run test:firebase` | **PASS 104/104** (704s) | 12 files; 94 prior + 10 CMS integration tests |
| Production build | `npm run build` | **PASS** | Compiled + 149 static pages generated |
| CMS browser drive | `node scripts/cms-check.mjs http://localhost:3001` | **PASS 13/13** | register→verify→apply→approve→studio→chapter→video submit→PDF note→start review→approve→publish→projection in Firestore→student blocked; screenshots in `docs/screenshots/phase5-cms/` |

Drive-closure findings (all drive-script fixes; product server behavior verified correct via
direct callable reproduction before each fix): approval scope subjectId must equal the seeded
curriculum `subjectIds` (`cbse-mathematics`); seeded curricula restored via idempotent
`firebase:seed` after a restart loss; reviewer must Start review before Approve (assignment
enforced server-side); publish `window.confirm` must be accepted by the drive. Details:
`docs/PHASE_05_COMPLETE_REPORT.md` §11, `docs/BUG_TRACKER.md` BUG-17…BUG-19.
