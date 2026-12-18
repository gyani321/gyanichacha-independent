# Phase 7.1 security and release verification | 2026-12-18

## Local release assessment

The Phase 7 baseline was already present at cfdba2a. Phase 7.1 retained it and closed the local security findings below. No billing, live Firebase operations, production CSP changes, commits, pushes or deployment were performed.

- **PASS** 38/38 focused unit tests, 11/11 focused integration tests, 18/18 probe checks, the admin and student browser workflow, lint, typecheck and the hosted build (192/192 pages).
- **FAIL** No unresolved final local test failure.
- **BLOCKED** No local verification step. Public release and real-minor participation remain outside this approval.
- **NOT TESTED** Deployed Render, real Firebase identities and remote indexes, full CMS content review from scratch, unrelated full suites and load tests.

See the [test matrix](PHASE_07_TEST_MATRIX.md) and [owner testing guide](PHASE_07_OWNER_TESTING_GUIDE.md).

## Findings and fixes

1. Leaderboard filters could select another academic group, including clearing the stream. The server now requires exact matches against the current profile. It filters candidate states against current accounts and profiles and, in cloud mode, active staging memberships. Only opted-in eligible adults appear. Classes 1 through 3 are excluded. Labels use rank only. No automatic names or aliases are returned. The scan remains bounded to 200 states, so large groups may be incomplete.
2. A student received HTTP 200 and three admin assessment rows during the initial local probe. The handler now requires content.read. The same operation returns 403 for students. The admin picker and server validate curriculum and subject against published questions.
3. A pre-existing nonqualifying day record could suppress the first qualifying event. A 60-day lookback could shift the run start and repeat streak awards. The transaction now advances once per qualifying IST date, preserves the existing reward values and issues the streak bonus on day seven only.
4. Late submissions could supply new answers and duplicate submissions could return recalculated grades. The transaction now grades current saved answers for late requests and returns the committed grading on replay. Missing result policies withhold keys. A changed replay and an answer supplied only after expiry are regression-tested.

## Browser and transport evidence

The editor created a ten-minute, five-mark assessment from two published fixture revisions. The editor could not publish. A separate super-admin published, inspected the attempt and graded its short answer. The student saw 2/2 pending manual review and then 4/5, 80%, passed. The runner archived the fixture through the authorized API. Existing CMS self-review restrictions remain unchanged.

Chrome retained production CSP. Test-only request routing mapped local Auth to a same-origin path and callable traffic to the actual Next.js POST route. One exploratory run logged React hydration error 418 during rapid login navigation. The runner now waits for the destination to load and asserts no page errors or CSP violations. The error did not recur in the final check. No production rendering changes were made.

The suite used an isolated demo Auth and Firestore pair with hosted deny-all rules. Direct authenticated key reads and wallet writes were denied. All 18 operations are private, storage independent and registered in the trusted route. Emulator mode intentionally omits cloud membership checks. A separate test exercised the route membership guard in simulated cloud mode with local records. No deployed Functions or Blaze services were involved.

## Indexes and hosting

No new composite indexes were identified. The combined equality filters are learnerState by boardId, grade and streamId, and assessmentAttempts by profileId and assessmentId. Other Phase 7 lookups use document IDs or bounded single-field filters. Keep default single-field indexing enabled. Emulator success does not verify a live index configuration.

No Phase 7.1 deployment configuration changes are required by the local implementation. Keep the existing hosted build and start commands, pinned Spark project, verified adult staging membership, server-only Admin credentials, disabled deployed Functions and Storage flags, and hosted deny-all rules. The hosted launcher supplies both server staging flags. Do not copy local emulator variables or test configuration to Render.

---

## Historical Phase 7 baseline | 2026-12-18

The following results describe the original run. The Phase 7.1 results above supersede its browser and leaderboard limitations.

## Checkpoint and corrections

The working tree contained assessment callables, student pages, admin authoring and grading, localized messages, dashboard integration and gamification modules. The original tracker lagged behind the implementation. The uncommitted checkpoint was retained.

The original probe reproduced 16/18. Both failures came from reading the student profile after scheduling Firestore writes in redeemReward.

- **redeem debits atomically** failed before the first debit could commit.
- **double redeem denied, balance intact** encountered the same transaction error. The fixture stayed at 100 coins instead of 80.

Redemption now reads the wallet, entitlement, profile and deterministic debit before writing. Either prior ownership or a recorded debit blocks repeats. The transaction returns the committed balance and updates spending, ownership, the profile mirror, ledger and audit together.

The checkpoint already allowed an unspecified assessment language and read achievement documents before writing awards. The probe verified listing and starting an unspecified-language assessment, one correct answer worth 10 XP and 2 coins, and unchanged XP on duplicate submission. The focused suite checks the first-quiz achievement and reconciles earned coins before seeding the spending fixture.

A browser check exposed two results defects. Pending scores now use the objective maximum, matching the percentage. Full review selects the key by question type so an empty option array cannot hide numeric, boolean or fill-in answers. Submission cancels a queued autosave.

## Evidence and boundaries

- The mixed attempt scored 2/5 on objective items, then passed with 7/10 after manual review. Cross-account access failed. A late save was rejected and a late submission flagged. Score-only results withheld answer keys.
- With 100 synthetic coins, the profile frame cost 20 and a second purchase was denied. Two competing purchases costing 50 and 40 then raced for 80 coins. Only one succeeded. The suite checks the resulting balance, spending total, profile, entitlements and ledger entries.
- npm run build:hosted generated 192/192 pages including the Functions build. npm run typecheck passed for the app and Functions. npm run test -- --maxWorkers=1 passed 193/193 across 19 files.
- Local Auth and Firestore emulators ran on demo-gyanichacha with a 384 MiB JVM heap limit and no data import or export. A temporary loopback HTTP host served the compiled Firebase callable wrappers in one Node process. The Functions emulator, live Spark transport, deployed infrastructure and persistent data were outside this run.
- The first focused run invoked the shared warm-up for all 120 exports in one process. FIREBASE_SKIP_WARMUP=true now skips that loop while retaining the health check. Default suite behavior is unchanged.
- Chrome used local requests only. The production CSP blocks local emulator connections, so the test browser bypassed CSP. Production headers were unchanged. Admin operations were exercised via callables. Admin browser flows, multi-day streaks, every badge, mastery and exhaustive leaderboard privacy were outside focused verification.
- Before release, review the leaderboard scope overrides and first-name fallback. The tested response omitted email addresses. This check alone cannot establish anonymity across all profiles.

## Original Phase 7 results

Lint passed. The assessment probe passed 18/18 and the focused assessment integration suite passed 5/5 with one worker and warm-up disabled. Chrome signed in as a second synthetic learner, opened the English list, answered three questions and submitted. Review showed 5/5 objective marks, 100%, manual checking pending and the numeric key 42. The Hindi list had zero horizontal overflow at 375 px. The emulator command exited successfully and shut down Auth and Firestore. No billing, deployment, real Firebase mutations, commits or pushes were performed.
