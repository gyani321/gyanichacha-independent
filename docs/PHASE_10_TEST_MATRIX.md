# Phase 10 local verification

2026-12-21 · Windows. All records and addresses are synthetic. The demo runner uses disposable Auth and Firestore, the Next.js production server on loopback and the existing authenticated allowlist. No hosted database was tested.

| Area | Result | Local evidence |
| --- | --- | --- |
| Strict types and lint | PASS | npm run typecheck checks both projects. Full ESLint and targeted checks after changes. .tmp10-types3.log, .tmp10-types4.log, .tmp10-lint3.log and .tmp10-lint4.log plus .tmp10-lint-final.log |
| Units | PASS | 242 in 26 files, single worker in .tmp10-unit.log. [Reporting tests](../tests/config/reporting.test.ts) also passed in .tmp10-focus.log |
| Periods and evidence | PASS | Leap month, completed weeks, academic boundary, 366-day cap, invalid dates, insufficient data, absent time vs zero, recent outcome sample, time caps |
| Analytics API | PASS | [Reporting probe](../scripts/phase10-check.mjs) checks empty state, today, subject/chapter/topic, 85% released grade with pending and hidden attempts excluded, 40% topic accuracy, three of five incorrect, XP, credits, achievements and concurrent duplicate pulse adding only 30 seconds |
| Snapshots | PASS | Prior completed week averages 80 and 60 to 70%, 1,980 seconds, prior comparison, completed month boundaries, on-demand generation, retry, delete, cross-account denial, pinned historical score, unchanged report after changing grade, superseded recommendation suppressed |
| Sharing | PASS | No automatic recipient, verified guardian and synthetic consent, wrong account or report, digest at rest, expired token, withdrawn consent, revoked relationship and revoked share. API redemption checked on each access |
| Notifications | PASS | Creation, stable repeat list, pagination, categories, unread count, read, unread, mark all, dismiss, authorized destination, cross-account and stale link denials, premium and moderation exclusions, disabled preferences, reminder eligibility |
| Job and mail controls | PASS | Invalid recipient, bilingual templates, disabled environment, no external adapter, isolated simulated state, duplicate manual passes, concurrent acquisition, due-time deferral, retry exhaustion, unauthorized execution and missing confirmation denied |
| Administration | PASS | Role enforcement, scoped bilingual announcement, deduplication, invalid markup rejected, cross-grade exclusion, aggregate response without target UID |
| Print and browser | PASS | Loopback Chrome desktop 1360 × 980, Hindi mobile 390 × 844, no page overflow in tested views, print media and A4 output, EN/HI file downloads, JPEG and PDF cross-reference checks |
| Final hosted build | PASS | .tmp83-build-1797822608947.log compiled both projects and produced 227/227 pages with one worker |
| Final reporting run | PASS | .tmp83-reporting-1797822800763.log includes the adult gate, expired consent, malformed policy exclusion, unique recommendation destinations, reporting and category switches, admin participation counts, expired snapshot and notice cleanup with grade preservation, updated browser captures and exports |
| Prior learning and commerce | PASS | .tmp83-regression-1797822203723.log, 7.3 lifecycle, 8.1 access, 8.2 billing probes. 20/20 Firebase tests across five files including assessment, learning, awards, backend route and hosted deny-all rules |
| Direct publishing | PASS | .tmp83-workflow-1797822434872.log, 278 requests, including revisions, author and reviewer authority, question keys, assessment timers, holds, moderation and history. Prior [8.3 matrix](PHASE_08_3_TEST_MATRIX.md) remains separate |
| Tutor compatibility | PASS | .tmp83-tutor-1797823555152.log checks disabled defaults, private and superseded material, premium gating, assessment freeze, allowance races, ownership, deletion, retention and Chrome controls with the deterministic local provider |
| External delivery, real guardian verification, production jobs | BLOCKED | No approved provider, verification process or reliable production runner. These were deliberately left disabled |
| Live acceptance, deployed indexes, real minors, other browser engines and real devices | NOT TESTED | Local-only scope. No real student or merchant data used |

## Corrections during verification

- FAIL in the initial type pass from an unused import. Removed it and passed both strict checks.
- FAIL in three initial probe runs. The progress fixture lacked the required published revision, a snapshot assertion incorrectly expected a superseded practice link, and the restored policy was null. Corrected fixtures and assertions. The server continued to deny unauthorized access.
- PASS in .tmp83-reporting-1797822110432.log after those corrections. Visual review then found a PDF bar crowding a Hindi label despite structural checks passing. Increased spacing and added a heading page-break guard. PASS on visual review of the new Hindi PDF first page with shaped Devanagari and clear spacing.

## Screenshots

[Analytics](screenshots/phase-10/01-analytics.png) · [Subjects](screenshots/phase-10/02-subjects.png) · [Activity](screenshots/phase-10/03-activity.png) · [Recommendations](screenshots/phase-10/04-recommendations.png)

[Weekly](screenshots/phase-10/05-weekly.png) · [Monthly](screenshots/phase-10/06-monthly.png) · [Print](screenshots/phase-10/07-print.png) · [Hindi](screenshots/phase-10/08-hindi.png) · [Mobile report](screenshots/phase-10/08-mobile.png) · [Mobile performance](screenshots/phase-10/08-mobile-performance.png)

[Notifications](screenshots/phase-10/09-notifications.png) · [Goals](screenshots/phase-10/10-goals.png) · [Preferences](screenshots/phase-10/11-preferences.png) · [Admin analytics](screenshots/phase-10/12-admin.png) · [Report settings](screenshots/phase-10/13-management.png) · [Email and jobs](screenshots/phase-10/14-operations.png)
