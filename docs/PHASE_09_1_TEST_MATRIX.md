# Phase 9.1 · Verification matrix

2026-12-20 · Local Windows workspace. Synthetic accounts on disposable demo-gyanichacha Auth and Firestore only. PASS is scoped to the named evidence.

| Check | Result | Evidence |
| --- | --- | --- |
| Lint and strict types | PASS | Full ESLint, focused changed-file lint, app and Functions typecheck. Final build recompiled both. |
| Units | PASS | 236 tests in 25 files, one worker, including [four tutor cases](../tests/config/tutor.test.ts). |
| Hosted production build locally | PASS | Original Next configuration, 209/209 pages in .tmp83-build-1797759878808.log. Includes both locales for both tutor routes. |
| Authorized account and academic resolution | PASS | Verified learner, confirmed adult flag required, CBSE class 6 and equivalent fractions. Different grade and injected grade denied. |
| Publishing and delivery | PASS | Created and published lesson via CMS. Draft, replaced pointer to another published revision, archived or draft header, hold and question type denied. |
| Entitlements | PASS | Locked resource absent from choices. New sends and saved history denied. Active simulated premium allowed, revocation denied. |
| Assessment integrity | PASS | In-progress attempt paused home and blocked send and history. Hidden score omitted, released score-only 40% fixture prompted review, subject mismatch omitted, private marker absent. |
| Private history | PASS | Second account read/delete denied. Follow-up, page two, expiry, physical pruning, deletion and no duplicated lesson excerpt in storage. |
| Quotas and idempotency | PASS | Replay charged once. Concurrent final slot yielded one HTTP 200 and one 429. Server selected the premium allowance. |
| Safety and display | PASS | Injection, markup and oversized prompts rejected. Unsafe mock output rejected. React plain text with fraction rendering inspected in Chrome. |
| Provider isolation | PASS | Unit environment matrix denied hosted and incomplete flags. Mock constructor refused normal environment. Offline default verified locally. Timeout and all seven modes × three reply languages exercised. |
| Student and administration | PASS | English desktop, Hindi mobile, lesson navigation, send, history, delete, saved Super Admin settings and denied student configuration. No transcript returned in settings. |
| Compatibility | PASS | Phase 7.3 CMS, 8.1 membership and 8.2 billing probes succeeded. 16 Firebase tests passed on the main run and 4 rules cases passed on the focused rerun. |
| Live staging, production, external model, paid usage, real minors | NOT TESTED | Outside approved local scope. Hosted denial tested by environment inputs only. |

## Browser evidence

[Lesson entry](screenshots/phase-09-1/01-lesson.png) · [Academic context](screenshots/phase-09-1/02-context.png) · [Tutor](screenshots/phase-09-1/03-tutor.png) · [Hindi mobile](screenshots/phase-09-1/04-mobile-hi.png) · [Super Admin](screenshots/phase-09-1/05-settings.png)

The [isolated check](../scripts/phase91-check.mjs) uses Chrome at 1360 × 980 and 390 × 844. It blocks non-loopback browser requests and bridges callable requests to authenticated Next handlers. Local CSP bypass permits the emulator bridge. This does not validate hosted CSP. Synthetic data includes illustrative test limits and a deliberately low test score. No actual student results are represented.

## Attempts and recovery

- FAIL · Initial typecheck reported three tuple spread errors. Explicit bilingual arguments fixed these. Rerun passed in .tmp91-types2.log.
- BLOCKED · Sandbox CSS loopback EACCES persisted in the compiler cache. Next declined worker threads on this Node version. Preserved that cache, restored original configuration and rebuilt successfully outside the sandbox.
- FAIL · Initial Chrome send timed out after API success. Firebase encoded optional undefined values as null. The client now omits them. Corrected authenticated API and full Chrome run passed in .tmp83-tutor-1797759955739.log.
- FAIL · .tmp83-regression-1797760047908.log ran the three compatibility probes successfully and passed 16 Firebase tests. The worker for the rules file exited with Windows code 3221226505.
- BLOCKED · Standalone Firestore retry .tmp91-rules.log lacked the global backend health endpoint. No assertions ran.
- PASS · .tmp83-tutor-1797760340326.log used the Next harness, refreshed the Hindi screenshot from scroll position zero, verified deletion via API and passed all four deny-all tests including the four tutor collections. No test services remained. The focused capture uses TUTOR_CAPTURE_MOBILE_ONLY=true. Final fixture lint passed in .tmp91-final-lint.log.
- The [verification log](TEST_PROGRESS.md) records intermediate attempts and final evidence.

## Reproduction

Run sequentially from the repository root with the installed dependencies, Java, Chrome and free ports 3001, 4400, 8080, 9099 and 9150. No persistent emulator import or export.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- --maxWorkers=1 --no-file-parallelism
node scripts/phase83-verify.mjs build
node scripts/phase83-verify.mjs tutor
node scripts/phase83-verify.mjs regression
```

The runner caps Java at 320 MiB and two processors. Next generates with one worker. Only tutor mode opts into the simulation. Test services stop after each run.
