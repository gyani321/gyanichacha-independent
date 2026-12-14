# Phase 5J.1 Tracker — Fully Functional Spark Backend (Next.js)

**Started:** 2026-12-13 · **Closed:** 2026-12-13 (code + local verification complete; live cloud activation pending owner ADC/applies) · Report: `docs/PHASE_05J1_REPORT.md`

| # | Item | Status |
|---|------|--------|
| 1 | Callable classification (83) | ✅ 75 allowed / 2 storage / 6 denied (allowlist in code) |
| 2 | Shared logic reuse | ✅ `.run()` invocation of canonical handlers |
| 3 | Next.js backend + Admin pinning | ✅ Route, guards, cmd.exe Windows build fix |
| 4 | AuthN/AuthZ | ✅ Verified token (checkRevoked), handlers + route pre-check; probes 401/404/200 |
| 5 | Typed transport (3 modes) | ✅ All services migrated |
| 6 | Adult cloud journeys | ✅ Code-ready; pending owner ADC + membership apply |
| 7 | Cloud admin setup | ✅ Tools + exact PowerShell commands (report §8) |
| 8 | Firestore initialization | ◐ Dry-run ready (18 records); apply blocked on ADC |
| 9 | Storage-independent CMS | ✅ Same handlers via Next transport (emulator parity + probe) |
| 10 | Storage-dependent denial | ✅ Route + upload-service guards |
| 11 | Capabilities | ✅ Transports; storage fail-closed |
| 12 | Emulator-free journeys | ✅ dev:cloud verified (health 200, no emulator listeners) |
| 13 | Tests | ✅ lint/typecheck · unit 165/165 · full Firebase **104/104** · CMS drive **13/13** (after warming; cold-load root cause documented) · build |
| 14 | dev:cloud startup | ✅ Windows EINVAL fixed (cmd.exe), verified |
| 15 | Docs | ✅ Report + architecture/transport/credential guides + updates |

**Restrictions honoured:** no Blaze, no Functions deploy, no bucket, no rules changes, no unauthorized cloud writes, no synthetic guardian in cloud, no automatic admin, no commits/pushes. Persistent emulator data untouched (isolated in-memory suites only).

**Remaining owner actions:** ADC login → dry-runs → membership/reference/bootstrap applies → `npm run dev:cloud` → sign in → `/en/admin`. See report §8.
