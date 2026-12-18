# XP and GyaniCoins Rules (Phase 7 initial configuration)

Source of truth: `functions/src/modules/learning/gamification-config.ts` (change policy there; historical ledger rows are never rewritten). Values below are the shipped starting defaults proposed in the Phase 7 brief.

| Event | XP | GyaniCoins | Notes |
|---|---|---|---|
| First video completion (per revision) | 20 | 5 | `complete:{contentId}:{revisionId}` |
| First written lesson / note / resource completion | 15 | 3 | Self-reported completion via learning progress (not assessed correctness) |
| Topic completion (all required resources) | 30 | 10 | Once per topic |
| Chapter completion (all required resources) | 50 | 15 | Once per chapter |
| Eligible correct quiz answer | 10 | 2 | Once per question revision ever; daily quiz-XP cap 200/day (IST) |
| First perfect quiz score (per assessment) | 50 | 10 | Objective-perfect counts at submit; subjective-inclusive only when fully graded perfect |
| Daily goal bonus (first time day XP ≥ 25) | 25 | 5 | Once per IST day |
| Seven-day streak (per streak run) | 100 | 25 | Once per consecutive-run start date |

Levels (cumulative XP): 0 Starter · 100 Explorer · 300 Learner · 600 Scholar · 1000 Achiever · 1800 Champion · 3000 Master · 5000 Legend.

Rules/invariants: XP is non-spendable; coins are non-monetary, non-purchasable, non-transferable, non-redeemable for cash. Balances derive only from ledger-backed transactions; negative balances are impossible (redemption checks balance in-transaction). Missed days never remove earned XP/coins. Repeat attempts earn no extra XP/coins beyond the once-per-question/perfect rules above (counters for submissions still record attempts). Daily goal/streak use Asia/Kolkata server dates.
