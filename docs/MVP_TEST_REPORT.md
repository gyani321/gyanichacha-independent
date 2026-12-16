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
| Deployed rules export | **BLOCKED** — Rules API returned 403 with owner ADC; owner must export from Console and compare (see tracker B1) |
| Hosted acceptance (Render URL, Super Admin login, tester journey) | NOT TESTED — no deployment exists yet |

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
