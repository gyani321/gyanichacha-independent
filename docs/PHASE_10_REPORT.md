# Phase 10 · Learning analytics, family reports and notifications

**Complete locally on 2026-12-21.** Synthetic verification passed with 242 unit tests, 20 Firebase regression tests, the Phase 8.3 workflow and Phase 9.1 compatibility probes, local authenticated reporting and export checks, ESLint, strict TypeScript and a 227-page hosted production build. [Verification matrix and screenshots](PHASE_10_TEST_MATRIX.md). Phases 9.2 and 9.3 remain on hold by owner decision. No Phase 11 development.

## What changed

- The dashboard links required learning progress to [performance and activity](LEARNING_ANALYTICS_ARCHITECTURE.md), date and curriculum filters, accessible charts, evidence-based next steps and reports. The four existing grade themes remain. Younger grades can expand a simpler presentation.
- [Metric definitions](ANALYTICS_METRIC_DEFINITIONS.md) explain sampled historical records, finalized performance, missing data and focused elapsed time. [Recommendation rules](LEARNING_RECOMMENDATION_RULES.md) use authorized curriculum references and outcomes. There is no AI integration.
- [Family reports](PARENT_REPORTING_GUIDE.md) provide weekly, monthly and custom date ranges, comparisons, history, bilingual print and downloadable PDF. [Report permissions](REPORT_SECURITY_AND_PRIVACY.md) preserve private snapshots with current access checks. No parent dashboard is required.
- The [notification centre](NOTIFICATION_ARCHITECTURE.md) supports opt-in goals and reminders, filtered history and authorized destinations. Super Admin can inspect aggregates and preview settings, templates, scoped announcements and local operations. [Email](EMAIL_PROVIDER_INTEGRATION_GUIDE.md) and [jobs](SCHEDULING_AND_BACKGROUND_JOBS.md) run only as isolated simulations.
- The implementation uses the existing trusted Next.js transport, grade and progress records, wallet events, membership resolver and notification store. No new provider dependencies or deployed workers.

## Owner verification on Windows

Use the existing local checkout with installed dependencies, compatible Java, Node, Firebase emulator cache and Chrome. Close only your own conflicting local services. The runner requires ports 3001, 4400, 8080, 9099 and 9150 available. Keep persistent emulator sessions separate. Use a scratch copy if you want to retain the supplied screenshots unchanged. Run from the repository root in PowerShell, one command at a time, stopping on any nonzero exit.

~~~powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- --maxWorkers=1 --no-file-parallelism
node scripts/phase83-verify.mjs build
node scripts/phase83-verify.mjs reporting
node scripts/phase83-verify.mjs regression
node scripts/phase83-verify.mjs workflow
$env:TUTOR_ONLY = "true"
$env:PRESERVE_TUTOR_CAPTURES = "true"
node scripts/phase83-verify.mjs tutor
Remove-Item Env:TUTOR_ONLY, Env:PRESERVE_TUTOR_CAPTURES
~~~

The build sets demo public variables and compiles the trusted backend. Each subsequent mode starts a disposable demo-gyanichacha Auth and Firestore pair, bounds Java to 320 MB and two processors, runs a loopback Next server and tears it down. The regression command already includes the deny-all rules suite. The last two environment variables avoid repeating that suite and replacing prior Tutor screenshots. Local logs may contain emulator-only login links. Keep them private.

Open the [screenshots](screenshots/phase-10/) and compare the English and Hindi reports. In .playwright inspect en-report.pdf, hi-report.pdf and monthly-print.pdf after the reporting command. Check the period, sample sizes, label spacing and chart captions. Expect 85% for the single released current-day score, 70% across two graded attempts in the prior week, 1,980 recorded seconds that week and no private keys. Check the log for permission denials, idempotency and cleanup assertions. Simulated email is never real delivery.

## Boundaries and decisions for the owner

The charts describe bounded observations. Legacy undated activity and grades without safe outcome projections cannot supply historical time or question accuracy. Totals for accounts and operational records are global. Learning engagement uses a labeled sample, unsuitable for population estimates. The PDF download uses raster pages for Hindi shaping. Use the HTML view for selectable, accessible text.

External report sharing requires verified recipient identity, separately reviewed consent and privacy controls. Real minors remain excluded. Production delivery needs approved sender, processor, credentials, suppression controls, reliable authorized job execution, retention enforcement and monitoring. Review indexes, read costs, reminder policy and adult-only staging separately before any rollout. Real payment processing and AI integrations remain disabled. No cloud changes, commits, pushes or deployments are part of this work.
