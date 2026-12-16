# MVP Test Report — Phase 6.1 Hosted Spark Release Candidate

**Date:** 2026-12-15 · Results distinguish local / emulator / real-Firebase /
hosted. No deployment exists yet, so hosted acceptance is **NOT TESTED**.

## Hosted runtime (local machine, production build, real project config)

Built with `npm run build:hosted` (functions compile + `next build`, staging
env inlined from the owner's existing web config) and started via
`node scripts/hosted-server.mjs` against `gyanichacha-913e9` using the
owner's local ADC **for local measurement only** (hosted runtime will use a
dedicated service-account secret file; personal ADC is never copied hosted).

| Check | Result |
| ----- | ------ |
| `GET /api/health` | PASS 200 `{"status":"ok","runtime":"hosted-spark"}` |
| `GET /en` homepage | PASS 200 |
| `POST /api/backend/healthCheck` (no token) | PASS 200 `{environment:"staging", emulator:false}` — proves Admin init + shared handlers against the real project (read-only) |
| `POST /api/backend/getMyAccount` (no token) | PASS 401 (fail-closed) |
| Launcher rejects emulator flags / wrong env | PASS by code inspection + design (fail-closed exits before spawn) |
| Memory (local Windows, after homepage+dashboard+backend hits) | ~130 MB working set / ~154 MB private ⇒ **likely fits Render Free 512 MB** for demo traffic with ~3× headroom; cold-start/sleep behaviour on Render itself NOT TESTED |

## CMS regression (Task 7) — resolved

Diagnosis: **emulator cold-load timing**, not a workflow defect.
`ContributorGuard` stranded approved contributors when the first
`getContributorProfile` hit failed loads, and first-hit
`createContentRevision` calls surfaced `deadline-exceeded` in the form.
Fixes: guard retries (×4 backoff), review-queue one automatic retry, drive
warms callables (unauthenticated 401s force loads) + reload loop. Result:
**`scripts/cms-check.mjs` 13/13 PASS** (contributor register/apply/approve,
chapter creation, studio landing, video submit, PDF note upload, review
queue + approve, publish projection, student blocked from studio).
Emulator file upload remains enabled locally; hosted Spark keeps it
route-denied with the existing Blaze explanation (verified in code/capabilities).

## Focused suites (this phase)

| Suite | Result |
| ----- | ------ |
| `npm run lint` | PASS |
| `npm run typecheck` (root + functions) | PASS |
| `npm run test` (unit) | PASS 183/183 (allowlist updated to 95) |
| `npm run build:hosted` | PASS 183 pages |
| Prior Phase 6 evidence (unchanged code paths) | learning integration 5/5, onboarding 9/9 combined 14/14; drives learning 15/15, auth 15/15, onboarding 7/7, parent 10/10 |

## Real Firebase (read-only, owner ADC, no writes)

| Check | Result |
| ----- | ------ |
| Firestore indexes list (`firebase firestore:indexes`) | PASS — `[]` (none deployed; none required) |
| Deployed rules export | **CLOSED 2026-12-16 (B1)** — owner inspected Console rules directly (intentional deny-all). Compatibility proven by test (below); repo mirror added as `firestore.hosted.rules` |
| Backend suites under deny-all rules (isolated emulator, hosted rules swapped in) | PASS **35/35** — learning 5 + provisioning 11 + onboarding 9 + dashboard 6 + hosted-denyall rules 4 (client read/write denied on users/studentProfiles/publishedContent/learningProgress/boards et al., incl. admin-claim clients) |
| Direct client Firestore dependency audit | PASS — only dead foundation services used client SDK reads (imported by nothing; removed); diagnostics probe 404s in production; all workflows use callable transport |
| Hosted acceptance (Render URL, Super Admin login, tester journey) | NOT TESTED — no deployment exists yet |

## Hosted auth 401 hotfix (2026-12-16, deployed commit 02544a8 symptom)

Live Render: login succeeds, Bearer present, token fresh/valid claims, but
`POST /api/backend/getMyAccount` → 401 with **no server log line** — the route
catch-all (`catch { return 401 }`) was discarding the underlying error, so
operational failures (credential load, IAM, Admin init) were
indistinguishable from bad user tokens.

Fix (this commit, pending owner redeploy):
- `verifyBackendToken` now stages failures (environment → admin-init →
  credential/token-verify) via pure `classifyAuthFailure` (unit-tested ×4):
  invalid/expired/revoked tokens stay generic **401**; operational failures
  return generic **500-class** and log
  `{"event":"backend-auth-failure", correlationId, stage, errorCode,
  expectedProjectId, credentialMechanism, clientStatus}` — no tokens,
  headers, emails, or credential contents. Revocation checks preserved
  (`verifyIdToken(token, true)` untouched).
- Hosted launcher preflight now **parses** the secret file at startup
  (JSON shape, PEM header, project pin) and fails fast with a stage-labelled
  message instead of serving opaque 401s (catches truncated/pasted-wrong
  Render secret files — a leading candidate root cause).
- Local evidence: malformed secret → launcher exits 1 with stage message;
  garbage Bearer token → 401 + structured `token-verify/auth/argument-error`
  log; bogus-key file passes shape check (signature stage still classifies
  independently). **Valid-token hosted verification remains pending owner
  redeploy + fresh login** (local personal ADC is `authorized_user` shape,
  correctly rejected by the hosted preflight; a real user token cannot be
  minted locally). If 401 persists after redeploy, the new log line's
  `stage`/`errorCode` identifies the exact failing layer.
- Suites: lint ✓ typecheck ✓ unit **187/187** ✓ hosted build ✓.

## Security review (Task 8, code-level)

Verified in source: ID-token verification with revocation checks
(`verifyIdToken(token, true)`, project-pinned), route cloud pre-check
(staging membership + active user re-read per call), storage-dependent
callables denied on Spark, guardian/synthetic callables hard-denied through
the route, 1 MB body cap, per-client rate limiting (now keyed to the last
X-Forwarded-For entry behind Render's proxy), `private, no-store` responses,
nosniff/HSTS/CSP headers (YouTube frames fixed), structured error mapping
(no stack/secret leakage; handler messages are curated), no arbitrary URL
fetching in student paths. Residual hosted considerations are documented in
`MVP_KNOWN_LIMITATIONS.md` (single-instance in-memory rate limiter, App
Check unenforced, deployed-rules parity unverified).
