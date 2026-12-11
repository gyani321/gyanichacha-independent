# Phase 4B.6 Report — Security Validation and Cloud Readiness

**Date:** 2026-12-11
**Status:** Complete (audit + targeted fixes). Nothing deployed; production remains blocked.

## 1. Executive summary

Audited authentication, all callable Functions, Firestore rules/indexes, consent lifecycle,
environment isolation and dependencies against the emulators. No critical/high defects in the
implemented system. Two verified issues were fixed (security headers; client self-create
rules). Full regression suites pass. Cloud deployment options are documented; the current
architecture is recommended to be preserved. See `docs/SECURITY_AUDIT.md` and
`docs/CLOUD_DEPLOYMENT_PLAN.md`.

## 2. Findings and fixes

| ID                                                                                     | Severity            | Disposition                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-01 Missing security headers/CSP                                                      | Medium              | **Fixed** — env-aware CSP (incl. `apis.google.com` for Google sign-in after browser-verified breakage), nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy; HSTS in production only |
| F-02 Client self-create of `users`/`studentProfiles` bypassing provisioning invariants | Low                 | **Fixed** — create rules deny; regression test added; server callables are the only creation path                                                                                                   |
| F-03 Registration email enumeration (`email-already-in-use`)                           | Low                 | Accepted/documented (Firebase-inherent; login/reset remain anti-enumeration)                                                                                                                        |
| F-04 `getGuardianDashboard` read inconsistency window                                  | Low                 | Accepted/documented — display-only; all writes recheck consent in transactions                                                                                                                      |
| F-05 Dev-tree audit findings via `firebase-tools` (14; prod audits 0)                  | Info                | Not force-fixed (breaking downgrade); revisit on upstream releases                                                                                                                                  |
| F-06 Revocation is detection-on-refetch; no token revocation/cache purge yet           | Medium (production) | Deferred production control — documented, not claimed                                                                                                                                               |

## 3. Validation results (2026-12-11)

| Check                       | Result                                                               |
| --------------------------- | -------------------------------------------------------------------- |
| `npm run lint`              | Passed (0 problems)                                                  |
| `npm run typecheck`         | Passed (root + Functions; Functions has no lint script)              |
| `npm run test`              | Passed — **89 tests**                                                |
| `npm run test:firebase:run` | Passed — **75 tests** (74 prior + 1 self-create regression)          |
| Browser: auth drive         | **15/15** under new CSP (incl. Google popup)                         |
| Browser: parent drive       | **9/9**                                                              |
| Browser: onboarding drive   | **4/4**                                                              |
| Browser: dashboard drive    | **14/14** (after cold-worker wait fix in the check script)           |
| Cloud restriction check     | Passed (notice + refusal, no account created)                        |
| `npm run build`             | Passed (after disk-cache cleanup; ~10 GB free after restart)         |
| Prod audits                 | Root `--omit=dev`: 0 · Functions: 0 · Full: 14 dev-tree (documented) |

Operational notes (recorded, not hidden): the workstation hit a full disk during validation
(ENOSPC broke one build attempt and killed a Turbopack dev cache); cleared regenerable
caches/logs only, then re-ran suites green. A server restart mid-phase cancelled background
emulator/dev processes; both were restarted and checks re-run.

## 4. Verdict

- **Phase 4 local development: ACCEPT** — emulator system is consistent, tested and
  deny-by-default; synthetic flows cannot reach cloud.
- **Production: BLOCKED** on owner approvals (Blaze + deployment, provider enablement,
  rules/functions deployment, ADC, App Check), real guardian verification + legal review,
  and session-revocation/cache/deletion design. No legal-compliance claim is made.

## 5. Owner actions / next steps

1. Git/GitHub setup (private remote, secret scan, first commit) — post-phase, owner-only.
2. Decide cloud path (recommended: Option B sequence in `CLOUD_DEPLOYMENT_PLAN.md`).
3. Commission guardian-verification + privacy/legal review before any minor onboarding.
4. Phase 5 only on explicit approval.
