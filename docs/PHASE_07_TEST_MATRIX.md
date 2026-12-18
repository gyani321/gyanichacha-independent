# Phase 7.1 test matrix

2026-12-18 | Local production build | Synthetic adult fixtures only

The counts below overlap by design. The probe repeats parts of the integration workflow. Browser and transport evidence is listed separately.

| Area | Result | Evidence |
|---|---|---|
| Unit tests | PASS 38/38 | Four focused files covering the policy, grading, Spark guard and cloud eligibility |
| Hosted route and emulator integration | PASS 11/11 | Nine assessment tests, one transactional award test and one staging gate test |
| Assessment probe | PASS 18/18 | Local Next.js endpoint with Auth and Firestore emulators |
| Hosted build | PASS 192/192 | Functions compilation and Next.js production build |
| Lint and typecheck | PASS | ESLint and strict application and Functions checks |
| Leaderboard filters | PASS | Foreign board, grade, learner ID and stream denied. Explicit null cannot clear a required stream. Global flag rejected. Unauthenticated access rejected. Grades 1 through 3 receive empty results. |
| Participant eligibility | PASS | Stale state cannot include a moved, inactive, managed, unconfirmed or opted-out participant. Injected name and alias, email and UID absent from entries. |
| Awards and levels | PASS | IST midnight, year boundary, leap day, every level threshold and all eight badge criteria. Bookmark before first qualifying event, duplicate event, same-day activity, days 7, 8 and 61, missed day and unchanged badge source tested. |
| Coins and entitlements | PASS | Earned ledger, profile mirror, spending total, one debit per reward, competing purchases, bonus-only denial before redemption and access after purchase |
| Grading | PASS | Changed replay returns committed grade. Late saves denied. Correct answer supplied only after expiry gets zero. Score-only key withheld. Subjective marks finalized after review. |
| Question scope | PASS | Matching published revisions accepted. Unpublished reference and mismatched curriculum rejected. |
| Administrative access | PASS | Student denied administrative listing, config, attempt inspection, grading, publication and archive. Editor denied publication. |
| Admin and student browser | PASS | Draft with 2 + 3 marks and 600 seconds, separate super-admin publication, sanitized start, student submission, inspection, grading, final 4/5 and 80% pass, then API archive |
| Production CSP | PASS locally | Browser checked production policy on login and assessment pages. Same-origin test routing, no policy bypass. Final run asserted no page errors and no CSP violations. |
| Registration and staging | PASS locally | 18 private, storage-independent allowlisted operations with compiled handlers. A separate test simulated cloud mode against demo records and denied missing membership for every operation, plus expired, suspended, unverified, mismatched or inactive cases. |
| HTTP controls | PASS locally | Missing or malformed tokens rejected, emulator token accepted. Success and error responses sampled for private, no-store. Hosted deny-all rules refused authenticated key read and wallet write. |
| Deployed Render and live Firebase | NOT TESTED | No deployment or live access. Real token signatures, production credentials, remote membership, indexes and proxy behavior require separate live validation. |
| CMS author-to-review pipeline | NOT TESTED | Browser fixtures start with published revisions. No self-review override. |
| Unrelated full regression and load tests | NOT TESTED | Focused verification only. No high-fan-out Functions emulator suite. |

**FAIL** None outstanding in the final local run.

**BLOCKED** None in the requested local checks. Real-minor participation remains disabled. This matrix does not authorize public release.

## Operation coverage

- Authoring and management cover createAssessment, publishAssessment, archiveAssessment, listAdminAssessments and getGamificationConfig.
- Student work covers listAvailableAssessments, startAssessment, getAssessmentAttempt, saveAssessmentAnswers, submitAssessment, getAssessmentResult and listMyAttempts.
- Review covers listAdminAttempts, getAdminAttemptDetail and gradeSubjectiveAnswer.
- Rewards cover getGamificationSummary, redeemReward and listLeaderboard.

See [owner procedure](PHASE_07_OWNER_TESTING_GUIDE.md) for commands and [report](PHASE_07_REPORT.md) for limitations.
