# MVP Release Tracker — Hosted Spark Demonstration (Phase 6.1)

**Date:** 2026-12-15 · **Target:** client demo by 2026-12-17 via Render
(onrender.com first, gyanichacha.com after). No Blaze, no deploy without
owner approval. Stop point: deployment approval checkpoint (Task 13).

## Repository state

- Branch: `main` · Working tree: large uncommitted change set (Phases
  5J.2–6.1, ~55 modified + ~25 new files). **Nothing committed/pushed.**
  Owner must review and commit the release candidate before Render can
  deploy from GitHub (see deployment guide §1).
- No secrets tracked: `.env*` (except `*.example`), `*service-account*.json`,
  `functions/lib`, `.next`, emulator exports are git-ignored (verified in
  `.gitignore`); `git status` shows no credential files.

## Implemented (verified locally)

- Hosted Spark runtime: `npm run build:hosted` + `npm run start:hosted`
  (fail-closed launcher, 0.0.0.0:$PORT, staging-pinned); local
  `dev:cloud` unchanged and still loopback-only.
- `GET /api/health` liveness probe; Render blueprint `render.yaml`
  (no secrets, free plan, Singapore).
- CSP now allows YouTube frame embeds (production bug fixed).
- ContributorGuard + Review Queue automatic single-retry on cold-load
  failures (CMS regression root cause: functions-emulator cold loads;
  studio flow now passes 13/13 warm).
- Upload behaviour unchanged: Storage callables route-denied on Spark,
  UI explains Blaze requirement; text lessons + YouTube work hosted.

## Release-blocking defects

| # | Item | Status |
| - | ---- | ------ |
| B1 | Deployed Firestore rules **closed 2026-12-16** | Owner verified deployed rules are intentional deny-all. Compatibility proven: no hosted workflow uses direct client Firestore access (dead foundation services removed; dev probe is production-404), and learning/provisioning/onboarding/dashboard suites pass **35/35 under deny-all rules** in an isolated emulator, plus a permanent `hosted-denyall.rules.test.ts` (4/4 client-denial assertions). `firestore.hosted.rules` added as the only deployable-to-hosted ruleset. Indexes remain verified `[]`. |
| B2 | No dedicated service account yet | Owner creates least-privilege SA + key (guide §IAM) and uploads as Render secret file |
| B3 | Firebase Auth authorized domains not yet updated for onrender/custom domain | Owner Console step (guide) |
| B4 | Demonstration content in real project | Owner creates via CMS per `MVP_DEMO_CONTENT.md` (existing live records reused; nothing auto-imported) |
| B5 | Repo not committed/pushed | Owner approval required (global restriction) |

## Hosting dependencies

Next.js production server + compiled `functions/lib` shared handlers in one
process (no static export). Render build installs root + functions deps
from lockfiles. Runtime needs Auth+Firestore via Admin SDK credentials and
the trusted Next backend route (`/api/backend/*`, 95 allowlisted callables).

## Configuration required (summary; see MVP_ENVIRONMENT_VARIABLES.md)

Build+runtime NEXT_PUBLIC_* (staging, project-pinned), server-only Admin
credentials (secret file preferred), Render PORT auto. Staging flags are
enforced by the launcher.

## Owner actions (in order)

1. Review/commit/push the release candidate.
2. Create least-privilege Firebase service account; download key; upload
   to Render as secret file `/etc/secrets/firebase-admin.json`.
3. Create Render web service from blueprint/repo; set public env values.
4. Add onrender hostname (+ later custom domain) to Firebase Auth
   authorized domains; confirm Google provider + email-templates/link
   domains in Console.
5. Export deployed Firestore rules from Console; compare with
   `firestore.rules`; deploy reviewed rules only if they differ and the
   owner approves.
6. Create demo content via CMS (or accept existing live records).
7. Run the verification procedure in the deployment guide; then connect
   gyanichacha.com when stable.

## Verification evidence (this phase)

Hosted build ✓ · launcher start ✓ (/api/health 200, homepage 200, backend
healthCheck `staging/emulator:false`, unauthenticated 401) · memory
~130 MB working set locally · lint/typecheck/unit ✓ · cms-check 13/13 ·
indexes read-only `[]`. Details: `MVP_TEST_REPORT.md`.
