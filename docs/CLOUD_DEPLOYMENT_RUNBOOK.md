# Cloud Deployment Runbook — Staged, Approval-Gated (Phase 5B.1F draft)

**Status:** PREPARED, NOT EXECUTED. Every step requires the explicit owner approval noted.
All commands use `--project gyanichacha-913e9` explicitly — never a default alias.
Current verified state: Spark (assumed; Console-confirm), no deployed functions verified,
Firestore `(default)` in asia-south1, one WEB app registered.

> Stop conditions: any step failing verification halts the sequence. Roll back per
> `CLOUD_ROLLBACK_PLAN.md` instead of improvising fixes against live config.

## Phase 0 — Approvals & safeguards (owner)

1. Approve Blaze enablement for `gyanichacha-913e9` (separate future production project stays Spark until created).
2. Console: create budget alerts (₹500 / ₹1,000 / ₹5,000) on the billing account; understand alerts ≠ auto-stop (cost doc §5).
3. Confirm region decision: Functions → **asia-south1** (matches Firestore). Requires a reviewed code change to `setGlobalOptions` + per-group resource options (inventory doc) — separate commit, owner-visible diff.
4. Confirm App Check provider choice (reCAPTCHA Enterprise default) and register the web app **[Console]**.

## Phase 1 — Authentication configuration [Console, owner]

Per `CLOUD_AUTH_SETUP.md` checklist: enable Email/Password + Google, support email, authorized
domains (localhost + staging domain), email templates/action URLs, enumeration-protection review.

## Phase 2 — Code readiness changes (separate reviewed commits, local verification first)

**Phase 5J update (2026-12-13, code prepared — not deployed):** the gate split is now
implemented (`assertBackendAccountAccess`: emulator, or default-deny cloud staging via
`GYANICHACHA_CLOUD_STAGING_ENABLED=true` + active `stagingTesters/{uid}`; synthetic fixture stays
emulator-only), cloud-dev credential ops are enabled for approved adult testers, and the region is
prepared to asia-south1 with `minInstances 0 / maxInstances 10 / 256MiB / 60s`. Full procedure:
`docs/SPARK_TO_BLAZE_UPGRADE.md`. Remaining at deploy time: per-group options review and the
`enforceAppCheck` flip (still `false` for first deploy).

## Phase 3 — Rules & indexes (first cloud writes to config)

```bash
npx firebase deploy --project gyanichacha-913e9 --only firestore:rules,firestore:indexes
```

Verify: Console shows rules/indexes; app reads still permission-denied until functions exist
(expected). Rollback: redeploy prior rules file (git history) — see rollback plan.

## Phase 4 — Functions deploy

```bash
npm run functions:build
npx firebase deploy --project gyanichacha-913e9 --only functions
```

Verify: `functions:list` shows the approved set (**excluding** `syntheticVerifyGuardian`);
`healthCheck` callable responds; logs show `auth` verifications sane, `app:MISSING` expected
until App Check ships (monitor mode follows).

## Phase 5 — Curated staging data (reference only)

Seed **only**: board/class/stream/subject/curriculum definitions the owner curates for testing.
Never import emulator exports (no auth identities, claims, password hashes, learner profiles,
consent records, audit history). Prefer the admin UI/API paths themselves for seeding so audit
trails are real. Verify drafts stay invisible to non-admin testers.

## Phase 6 — Cloud administrator (designed process, security checklist §4)

Run the future ADC-based bootstrap in dry-run, review output, confirm explicitly, then apply.
Sign in as that admin → `/admin` overview loads → claim refresh after re-login verified.

## Phase 7 — Verification battery

- Real email verification + password reset round-trips (adult tester accounts only).
- Role journeys: super-admin/admin/editor/reviewer landings + permission denials.
- Negative tests: student→admin URLs, forged role inputs (callables reject), cross-learner access.
- Browser smoke on staging domain (EN/HI, mobile overflow spot-check).
- Logs/cost review after 24h: invocation counts, GB-seconds, Firestore reads/writes vs quotas.

## Phase 8 — App Check enforcement (separate, later approval)

Ship site-key build → monitor ≥1 week → enforce per group (admin/curriculum writes first) →
watch invalid-token metrics; rollback = flip enforcement off + redeploy (rollback plan).

## Phase 9 — Frontend staging access

Deploy the web build with staging env (`APP_ENV=staging`, project locked) to the owner-chosen
host; authorized-domains updated; smoke-test login→resolver destinations. Production project,
custom domain, and public launch remain future phases.
