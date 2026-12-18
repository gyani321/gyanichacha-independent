# Gamification Architecture (Phase 7)

One engine (`functions/src/modules/learning/gamification.ts`) used by learning progress, bookmarks, and assessments. No client ever supplies balances.

## Event flow

Qualifying server events → `awardEvent()` transaction:
1. Deterministic ledger key `xpEvents/{profileId}_{eventKey}` — exists ⇒ no-op (retries/refresh/concurrency safe).
2. Counters on `learnerState/{profileId}` updated in the same transaction; totals mirrored to `studentProfiles/{profileId}` (`xpTotal`, `coinBalance`) for existing dashboard fields.
3. `coinTransactions/{profileId}_{eventKey}` written whenever coins move (positive awards and negative redemptions), with running `balanceAfter`.
4. Daily goal + streak bonuses evaluated inside the same transaction (see rules doc); badges evaluated from post-event counters and created once (`achievements/{profileId}_{badgeId}`).
5. Audit entry (`gamification_award` / `reward_redeemed`) in the same transaction.

## Source events

- Resource completion (`updateLearningProgress` with action=completed → state completed): `complete:{contentId}:{revisionId}` per type, plus `topic:{topicId}` / `chapter:{chapterId}` when every required (lesson/video) published resource in the unit is complete against current revisions.
- Bookmark created: `bookmark:{contentId}` (counter only, 0 XP/coins).
- Assessment submitted: `quiz-submit:{attemptId}` (counter + qualifying day), per correct objective answer `quiz-correct:{revisionId}` (once ever per question revision; daily quiz-XP cap applies), perfect score `perfect:{assessmentId}` (once per assessment definition).

## Daily activity (Asia/Kolkata)

`learnerDays/{profileId}_{YYYY-MM-DD}` (IST date from server clock): `qualifyingEvents`, `dayXp`, `quizXp`, `goalAwarded`. Streak = consecutive IST days with qualifying events, walked back ≤60 days in-transaction. Opening pages never counts; only completions/submits.

## Levels & badges

Levels from cumulative XP thresholds (config). Badges are pure functions of recorded counters (`evaluateBadges`) — no subjective/manual awards, no duplicates (deterministic docs).
