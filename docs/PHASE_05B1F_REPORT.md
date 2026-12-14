# Phase 5B.1F — Real Firebase Cloud Integration and Staging Readiness

**Date:** 2026-12-12 · **Version:** 0.11.0 (uncommitted; HEAD `d09a7a4`)
**Status:** Readiness complete. **Nothing deployed, no billing activated, no cloud writes.**
Companion docs: `CLOUD_STAGING_GUIDE.md`, `CLOUD_FUNCTIONS_INVENTORY.md`, `CLOUD_AUTH_SETUP.md`,
`CLOUD_SECURITY_CHECKLIST.md`, `FIREBASE_COST_ESTIMATE.md`, `CLOUD_DEPLOYMENT_RUNBOOK.md`,
`CLOUD_ROLLBACK_PLAN.md`.

## 1. Verified current cloud configuration (read-only CLI, 2026-12-12)

- CLI identity: owner Gmail (`firebase login:list`); sole accessible project `gyanichacha-913e9`
  (#976320644909, resource location unspecified).
- Web app: “GyaniChacha Web” `1:976320644909:web:baa10374184c15165cb5a4` — **verified**.
- Firestore `(default)`: STANDARD/FIRESTORE_NATIVE, **asia-south1**, `freeTier: true` — **verified**
  (`firestore:databases:list --json`).
- Functions: `functions:list` **failed via CLI** → recorded as “none verified deployed”;
  owner Console confirmation required (consistent with Spark).
- Storage buckets / Auth providers / billing plan / enabled APIs: **not inspectable via Firebase
  CLI** — owner Console checks listed in `CLOUD_AUTH_SETUP.md` / staging guide. No credentials printed.

## 2. Cloud-ready components (verified locally — emulator)

Auth journeys, provisioning/consent/onboarding/dashboard callables, admin + curriculum domains,
rules/indexes, resolver routing: 94/94 integration tests (twice), 114→128 unit tests, browser
drives green (5B.1E). Architecture preserved (Next.js + Firebase, callable-only privileges, ADR-034).

## 3. Remaining Spark-plan limitations

Functions cannot deploy on Spark (Blaze required); Storage effectively unavailable; named
Firestore databases/PITR/backups unavailable; Cloud Build/Artifact Registry metered on Blaze.
Controlled staging at expected volumes fits inside Blaze no-cost quotas (₹0–~₹200/mo estimate,
assumptions in cost doc) — the gate is the owner’s billing decision + safeguards, not usage cost.

## 4. Environment architecture changes (implemented + tested this phase)

- Staging app-env locked to `gyanichacha-913e9`; production must not use the staging project;
  emulator mode rejected under staging; missing cloud config fails closed naming keys.
- Functions runtime rejects emulator signals under staging/production.
- Verify page hides emulator-specific guidance outside emulator mode.
- `dev:local` unchanged; `dev:cloud` restrictions unchanged (auth credential ops still
  emulator-only by design). Tests: `firebase-mode.test.ts` (+6), `cloud-env.test.ts` (8).

## 5. Authentication readiness

Reviewed: flows complete in emulator; cloud differences tabled in `CLOUD_AUTH_SETUP.md`.
Blockers before real emails: Blaze decision, reviewed staging auth enablement, accounts-domain
gate split, Console provider/domain/template setup (checklist prepared, nothing modified).

## 6. Functions deployment inventory

45 callables inventoried with auth/permissions/region/runtime/resources in
`CLOUD_FUNCTIONS_INVENTORY.md`. **Critical finding:** the entire accounts domain (13 callables:
provisioning, consent, onboarding, dashboard) is emulator-gated and refuses in cloud — deployable
as-is are health/auth-context (2), admin (4), curriculum (26). Region must move
`us-central1` → `asia-south1` at deploy time (reviewed change). All callables currently
`enforceAppCheck: false` (monitor-first).

## 7. Firestore & Storage readiness

Rules/indexes prepared locally, **not deployed**; callable-only model preserved (ADR-034).
Staging init plan = curated reference data only; **no emulator export/Auth identity/claim/
consent migration**. Storage: app needs none today (uploads denied); future layout + Blaze
costs documented in security checklist §6. No bucket provisioned.

## 8. Administrator bootstrap design

Prepared (security checklist §4): separate ADC-based future process with explicit project lock,
verified-identity precondition, dry-run + typed confirmation, idempotency, audit evidence,
claim verification, production-ID rejection. Emulator bootstrap untouched. **No cloud admin created.**

## 9. App Check strategy

Foundation exists (reCAPTCHA Enterprise provider, debug token local-only). Plan: register →
monitor ≥1 week → enforce per group. `app:MISSING`+`auth:VALID` in emulator logs explained
(App Check no-op locally; Auth token valid). Flutter providers noted for later. Not enabled remotely.

## 10. Minor-safety restrictions

Synthetic verification is backend-enforced emulator-only (tested). Staging scope = adult testers
only, no real child accounts/PII, no synthetic consent in cloud, Analytics never initialized.
Legal prerequisites for real launch enumerated in the security checklist (guardian verification
method, DPDP/child-data review, revocation/deletion design) — none treated as done.

## 11. Estimated staging costs

Official-pricing-based scenarios in `FIREBASE_COST_ESTIMATE.md`: light staging ₹0/mo inside
no-cost quotas; busy staging ≈ ₹160/mo order-of-magnitude; runaway guardrail scenario shows why
caps/alerts matter. Budget alerts ≠ auto-stop; no project-wide hard cap exists — stated plainly.

## 12. Owner-console checklist

Auth providers/domains/templates, App Check registration, billing/budgets, Storage bucket
existence, enabled APIs, Functions console confirmation — consolidated in `CLOUD_AUTH_SETUP.md`
§4 and the runbook. Nothing was changed by this phase.

## 13. Exact proposed deployment sequence

`CLOUD_DEPLOYMENT_RUNBOOK.md` Phases 0–9 (approvals → safeguards → Auth console → code split →
rules/indexes → functions → curated data → cloud admin → verification → App Check → frontend),
every command pinned with `--project gyanichacha-913e9`. Rollback per `CLOUD_ROLLBACK_PLAN.md`.

## 14. Automated test results (this phase)

Lint ✓ · Typecheck (root+Functions) ✓ · Unit **128/128** (114 baseline + 6 env-lock + 8 cloud-gate)
· Emulator-guard targeted suite **6/6** (against persistent suite; warmer 44/44) ·
Production build ✓. Full 94-test suite not re-run this phase (no functions/test-logic changes
beyond the env guard; the two consecutive 94/94 runs stand from 5B.1E).

## 15. Remaining blockers

1. Owner billing decision (Blaze) + safeguards. 2. Accounts-domain gate split (reviewed code change).
2. Region move us-central1 → asia-south1 + per-group resource options. 4. Staging auth enablement
   change. 5. Console configuration (providers, domains, templates, App Check, Storage check).
3. Cloud admin bootstrap implementation (separate reviewed script). 7. Legal/privacy prerequisites
   for any minor-facing launch. 8. v0.11.0 commit (owner) — currently uncommitted on top of `d09a7a4`.

## 16. Required owner approvals

Blaze enablement; budget/alert values; region change; gate-split code change; auth enablement for
staging; rules/indexes deploy; functions deploy; curated-data seed; cloud admin creation;
App Check enforcement timing. Each is a separate explicit approval in the runbook sequence.

_Also recorded: the reported Firestore Emulator exit-code-1-after-export observation was preserved
as-is; persistent backups remain intact (9 snapshots at last doctor check) and no claim of a fix
is made. Interactive Ctrl+C export remains NOT TESTED in automation._
