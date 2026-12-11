# Phase 5A Report — Secure Admin Foundation

**Date:** 2026-12-11
**Status:** Complete (emulator-only). Phase 5B not started; nothing deployed.

## 1. Executive summary

Implemented the administrative account foundation: an extensible permission model
(`super-admin`/`admin`/`editor`/`reviewer` extending existing roles), a guarded
emulator-only bootstrap script, server-authorized admin callables (context, overview
aggregates, paginated user directory, audit log), and a responsive bilingual admin shell
with Overview/Users/Audit Logs implemented and remaining curriculum modules labelled
coming-soon. No public admin registration and no client-side privilege assignment exist.

## 2. Implementation

- **Permissions:** `functions/src/modules/admin/permissions.ts` (pure, unit-tested);
  roles stored on `users` docs + `role` custom claim set only by trusted server ops.
- **Callables:** `getAdminContext`, `getAdminOverview` (bounded `count()` aggregates +
  last-10 audit projection), `listAdminUsers` (cursor pagination, role/status filters,
  minimal fields — no email/tokens/evidence), `listAdminAuditLogs`. Every call rechecks
  emulator-only runtime, verified email, active provisioned account, stored-role permission.
- **Bootstrap:** `npm run admin:bootstrap -- --email <synthetic> --role <role>` —
  demo-project guard, verified-user requirement, idempotent, audited; live-project
  refusal verified (exit 1 in both flag combinations). No embedded credentials.
- **UI:** `/[locale]/admin` shell (collapsible sidebar, mobile drawer, topbar with
  identity/role, language switcher, logout), `/admin/login`, `/admin/users`,
  `/admin/audit-logs`; EN/HI parity; no protected-content flash (guard renders only
  loading/denied states until the server context succeeds).

## 3. Validation results (2026-12-11)

| Check                                     | Result                                                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run lint`                            | Passed                                                                                                    |
| `npm run typecheck`                       | Passed (root + Functions)                                                                                 |
| `npm run test`                            | Passed — **93 tests** (89 prior + 4 permission-model)                                                     |
| `npm run test:firebase:run`               | Passed — **84 tests** (75 prior + 9 admin integration)                                                    |
| `npm run build`                           | Passed                                                                                                    |
| Bootstrap CLI                             | Promotes designated identity ✓ · duplicate run idempotent ✓ · live-project refusal ✓                      |
| Browser drive (`scripts/admin-check.mjs`) | **8/8** — overview counts, users without emails, audit bootstrap entry, student denial, mobile overflow 0 |
| Screenshots                               | `docs/screenshots/phase5a/` (overview desktop/mobile, users, audit, denied)                               |

## 4. Limitations and remaining work

- Read-only foundation: no role editing, deletion, impersonation or exports (by design).
- Curriculum modules (boards→bulk import→settings) are labelled coming-soon placeholders;
  CRUD belongs to 5B+. Competitive programs remain independent future programs.
- Production admin provisioning, App Check, ADC and deployment remain owner-gated
  (see `docs/CLOUD_DEPLOYMENT_PLAN.md`).
