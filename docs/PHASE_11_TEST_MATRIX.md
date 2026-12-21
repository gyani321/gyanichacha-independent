# Phase 11 verification · Windows

All PASS results are local. The production-mode web build targets disposable demo services. Test addresses, guardian links, records, model responses and charges are synthetic. Log names are local evidence references, excluded from Git.

| Area | Result | Evidence |
|---|---|---|
| Baseline | PASS after selector correction | .tmp83-baseline-1797839478646.log recorded six views then failed on an absent writer heading. .tmp83-baseline-1797839644313.log resumed writer and admin only |
| Code checks | PASS after correction | npm run typecheck for both projects, npm run lint, npm test -- --maxWorkers=1 --no-file-parallelism. 246 tests in 27 files. First lint picked up an ignored Codex utility. Excluded .agent-local and reran successfully |
| Guard units | PASS | production.test.ts checks UTF-8 byte limit, envelopes, media, origins, key-map rollover and explicit indexing. Existing Spark, staging, roles, assessment, billing, AI and reporting tests included |
| Dependency review | PASS runtime, open development risk | Runtime audit and functions clear. Full final npm audit returned 13 moderate, zero high or critical. See security audit |
| Hosted command | PASS | .tmp83-build-1797840912193.log, shared handler compile and Next 16.5.2, one page worker, 231/231 generated |
| Preflight | PASS | node scripts/preflight-test.mjs checks temporary synthetic RSA input and 14 invalid environments including disabled simulation flags, wrong project, debug, emulators and malformed secret |
| CLI compatibility | FAIL then resolved | First attempt .tmp83-candidate-1797841114788.log stopped at Java 25 requirement. Compatible pinned CLI and scoped tar patch used for all subsequent emulator checks |
| Candidate | PASS | .tmp83-candidate-1797843669417.log, Chrome login, desktop, tablet, mobile, both locales, four themes, contributor, admin. No overflow, Tab focus and zero selected axe violations. See [measurements](PERFORMANCE_BENCHMARK.md) |
| Security and privacy | PASS | Same candidate. No-index headers on all eight routes, object CSP, closed robots and sitemap, liveness 200 and demo readiness 503. Missing token 401, foreign origin 403, foreign UID and unconfirmed request 400. Own basic export, concurrent request convergence, account status display and synthetic restore |
| Core regression | PASS | .tmp83-regression-1797843791881.log. 20 tests in five files including direct rules denial, synthetic registration, learning, assessments, grade and reward boundaries and HTTP route. Additional 7.3 classes, onboarding, contributor scope, editing, self-review and seven question types |
| Entitlements and payment simulation | PASS | Same regression. Concurrent debit, duplicate, scope, expiry, achievement, coupons, signature tamper, replay, renewal, cancellation, refund and independent wallet |
| Publishing | PASS | .tmp83-workflow-1797844068640.log. 278 requests including cursors, editing, moderation, holds, assessment lifecycle, premium and reporting controls |
| Tutor | PASS | .tmp83-tutor-1797844179086.log. Disabled default, draft and premium denial, active attempt freeze, concurrent limits, privacy, retention, bilingual browser and settings. Rules covered in regression |
| Reporting | PASS on fresh retry | .tmp83-reporting-1797844703537.log stopped at ECONNRESET. Set Connection close on test requests. .tmp83-reporting-1797844875623.log passed analytics, immutable weekly, monthly and on-demand records, guardian consent, token expiry, revocation, inbox, goals, administrative privacy, leases, email isolation and cleanup |
| Chrome report exports | PASS | Same rerun. English and Hindi downloads with file checks. Browser print generated tagged PDFs with ToUnicode and StructTreeRoot markers. This is structural evidence only. Direct downloads remain images. HTML is the accessible equivalent |
| Final checks | PASS | Targeted lint of launcher and test scripts, document links, 1884 translation entries per locale, redacted risk scan and git diff --check. Nine monitored ports clear. Only pre-existing Node PID 16280 remained |
| External gates | BLOCKED | Hosted IAM, DNS, trusted edge, real guardian verification, production backup, delivery, model, payment and monitoring require approvals or infrastructure |
| Additional checks | NOT TESTED | Actual hosted acceptance, real users, live providers, physical devices, field vitals, independent penetration testing, screen-reader certification, PDF/UA, DR failover and operating SLAs |

Browser routing intentionally replaces local Functions requests with loopback Next calls. CSP is bypassed for that shim. Response headers were inspected and full CSP behavior requires separate hosting acceptance. No live project was used.
