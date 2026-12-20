# Phase 8.1 verification · 19 December 2026

## Local procedure

Use Node 24, Chrome, installed repository dependencies and an empty disposable demo project. Bind only to loopback. Use the emulator environment in [the previous matrix](PHASE_07_3_TEST_MATRIX.md), including demo IDs at build time. Run with free ports 3001, 8080 and 9099. No persistent import, export, Storage or Functions emulator is needed.

```powershell
npm.cmd run build:hosted
npm.cmd test -- --maxWorkers=1 --no-file-parallelism
npm.cmd run typecheck
npm.cmd run lint
$env:JAVA_TOOL_OPTIONS='-Xmx320m -XX:ActiveProcessorCount=2'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
$env:FIREBASE_SKIP_WARMUP='true'
node_modules\.bin\firebase.cmd emulators:exec --only auth,firestore --project demo-gyanichacha "node scripts/phase81-local.mjs"
```

The local runner starts Next on port 3001, invokes the Phase 7.3 fixture first, then the Phase 8.1 probe, Chrome and four regression files sequentially. It closes the server on exit. Chrome blocks external requests, uses a browser-only CSP override and forwards Firebase callable traffic to the actual local Next API with the authenticated token. Production security configuration is unchanged.

## Results

| Check | Result | Evidence |
| --- | --- | --- |
| Hosted production build | PASS | Functions compilation and Next, 203 static pages with demo configuration |
| Lint and strict types | PASS | ESLint, root and Functions TypeScript exited zero |
| Unit | PASS | 221 tests across 22 files, one worker |
| 1. Free learning | PASS | Existing published items readable before configuration. Free lesson still available after expiry, cancellation and revocation |
| 2–3. Premium access | PASS | Active scoped simulation returned lesson text and external video metadata. No grant denied lesson, video, note and resource reads |
| 4. Safe metadata | PASS | Four locked entries lacked private fixture values and did not count as required. Membership response excluded private values |
| 5–6. Lifecycle | PASS | Expired, cancelled and revoked subscriptions denied protected reads. No client activation accepted |
| 7–8. Isolation | PASS | Mismatched learner and curriculum denied for grants and membership. Other grade could not redeem |
| 9–10. Redemption | PASS | Three simultaneous requests across two offers, including a duplicate. Exactly one successful debit of 30 from 40 test points. Stale version and repeat rejected |
| 11–12. Achievements | PASS | Valid trusted badge opened video. Unknown badge ID, mismatched profile and revoked badge rejected |
| 13. Assessment security | PASS | Locked start denied. Sanitized questions with simulation. Resume, save and submit denied after loss of access |
| 14–15. Administration | PASS | Super Admin plan and policy writes, lookup and history. Student writes and stale plan rejected |
| 16. Lifecycle | PASS | Six Phase 7.3 groups including all question types, withdrawal, restoration and audited self-review. A separate learning test verified editor denial, live reclassification, retention across republish and explicit restoration of free access |
| 17. Learning and wallet | PASS | 16 tests in four files, including existing progress, grading, XP, wallet, bonus grant, leaderboard and staging checks |
| 18–19. Language and layout | PASS | English desktop at 1360×950 and Hindi mobile at 390×844. Seven screenshots across public, student and admin views. Screenshot and document overflow checks |

The final runner exited zero and shut down the temporary server and emulators. Firebase CLI warned that a future release will require Java 25 or newer.

## Exceptions and limits

- **FAIL, resolved**. The original allowlist count assertion expected 114. Updated to 117 with three explicit names. The initial probe expected 409 for stale configuration. The Next route returned 400 for failed-precondition. The corrected probe checks the actual HTTP contract.
- **BLOCKED, resolved**. Turbopack workers hit loopback EACCES and reused a cached failure. Retaining the old cache under a different name and allowing local worker connections produced a successful clean build.
- **NOT TESTED**. Live owner acceptance, hosted transport and indexes, private media delivery, full Storage-dependent integration suite, exhaustive locale/device combinations, real billing and payment webhooks. No live operation was requested or performed.
