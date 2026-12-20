# Phase 8.2 verification · Local demo environment

## Reproduction

Use a clean, disposable Auth and Firestore session, Node 24, the installed Firebase CLI and Chrome. The local production build uses the demo project. The isolated runner sets the extra mock switch for its child processes only. Leave that switch unset elsewhere. No imports or exports of persistent emulator data.

```powershell
$env:NEXT_PUBLIC_APP_ENV="development"
$env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS="true"
$env:NEXT_PUBLIC_FIREBASE_PROJECT_ID="demo-gyanichacha"
$env:NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="demo-gyanichacha.appspot.com"
$env:GCLOUD_PROJECT="demo-gyanichacha"
$env:FIREBASE_ADMIN_PROJECT_ID="demo-gyanichacha"
npm.cmd run build:hosted
npm.cmd test -- --maxWorkers=1 --no-file-parallelism
npm.cmd run typecheck
npm.cmd run lint
$env:JAVA_TOOL_OPTIONS="-Xmx320m -XX:ActiveProcessorCount=2"
$env:FIREBASE_SKIP_WARMUP="true"
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK="true"
node_modules\.bin\firebase.cmd emulators:exec --only auth,firestore --project demo-gyanichacha "node scripts/phase82-local.mjs"
```

The runner starts Next on 127.0.0.1 port 3001. It uses the Phase 7.3 seed, Phase 8.1 access checks, the Phase 8.2 payment probe, a browser session and sequential regression suites. It waits between groups for the shared request window. A synthetic signing key exists only in the probe process. The test invokes the compiled internal notification handler using raw buffers. There is no public payment callback.

## Evidence

| Requirement | Result | Observed |
| --- | --- | --- |
| Build, lint, typecheck | PASS | Hosted production command produced 203 static pages. ESLint and root and Functions strict type checks exited zero. |
| Unit suite | PASS | 225 tests in 23 files, including local guard, amounts, period arithmetic and transition validation |
| 1–3. Valid, invalid and authoritative checkout | PASS | Three interval versions, stale quote, inactive price, cross-curriculum request, client amount and success claim. Repeated confirmation returned the same pending order. |
| 4–6. Capture, failure and signatures | PASS | Signed capture unlocked a protected lesson. Missing key, changed bytes and stale delivery rejected. Failed renewal added no time. |
| 7–9. Duplicate, reorder and recovery | PASS | Repeated event did not extend expiry or add a receipt. Lower sequence ignored. An early event entered retry and later reconciled. |
| 10–11. Renewal and cancellation | PASS | Quarterly renewal extended the first period. End cancellation retained access until simulated expiry. Pending checkout cancellation, expiry and immediate revocation exercised. |
| 12. Refunds | PASS | Student and unconfirmed refund denied. Retried partial refund applied once, retained access and full refund revoked the current grant. |
| 13–14. Discounts and concurrency | PASS | Fixed and percent calculations, expired code, account cap, two eligible accounts racing for one use, release after cancellation |
| 15. Account isolation | PASS | Other account denied status and subscription cancellation. Its history excluded the first payer's order. |
| 16–18. Learning and rewards | PASS | Premium opened after capture. Expiry blocked premium-only access. Free lesson and earned resource still opened. Wallet unchanged. Phase 8.1 badge checks passed. |
| 19. Hosted prohibition | PASS | Unit tests reject absent switches, staging, production app mode, Render marker, wrong project and non-loopback host. Mock and notification internals are outside the route allowlist. No live environment contacted. |
| 20. Earlier functionality | PASS | Six Phase 7.3 and five Phase 8.1 probe groups including CMS lifecycle, key isolation, coin concurrency, achievements and self-review |
| Firebase regressions | PASS | 16 tests in four files. Assessment grading, answer isolation, learning, republishing, XP, wallet, staging and private route registration passed. |
| Browser | PASS | Chrome at 1360×950 in English and 390×844 in Hindi. Coupon entry, quote review, confirmation, pending status, cancellation and billing administration rendered without document overflow. |

The final local run exited zero and stopped Next, Auth and Firestore. The browser harness blocks non-loopback requests, forwards emulator callable traffic to the actual Next route with authentication and overrides CSP only inside Chrome. No security configuration changed. The emulator CLI warned that a future version will need Java 25 or newer.

## Exceptions

- **FAIL, resolved**. The first build exposed a test fixture type mismatch with Next's ProcessEnv declaration. The pure environment guard now takes a read-only string map. The next build passed.
- **FAIL on initial combined run**. Shared loopback traffic hit the existing 180-request minute limit, resulting in HTTP 429 during checkout and later test setup. The harness now waits for fresh windows. No application limit changed. The complete rerun passed.
- **NOT TESTED**. Real provider, SDK, merchant account, real recurring debit, public webhook delivery, hosted acceptance, tax invoices, full Storage integration, production indexes and provider outage handling. These are outside this phase.
