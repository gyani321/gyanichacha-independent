# Phase 7 local verification | 2026-12-18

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

## Final results

Lint passed. The assessment probe passed 18/18 and the focused assessment integration suite passed 5/5 with one worker and warm-up disabled. Chrome signed in as a second synthetic learner, opened the English list, answered three questions and submitted. Review showed 5/5 objective marks, 100%, manual checking pending and the numeric key 42. The Hindi list had zero horizontal overflow at 375 px. The emulator command exited successfully and shut down Auth and Firestore. No billing, deployment, real Firebase mutations, commits or pushes were performed.
