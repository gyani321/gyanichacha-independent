# Assessment & Gamification API (Phase 7 callables)

All operations are existing callable transports (emulator / Next Spark API / future Functions) with server-side auth, staging, and scope checks. Learner callables accept optional `learnerId` for guardian-managed learners (consent re-checked by `resolveLearner`).

## Assessments (admin)

| Callable | Caller | Purpose |
|---|---|---|
| `createAssessment` | editor/super-admin, or contributor within scope (`assertCanAuthorInCurriculum`) | Create draft referencing published question revisions (validates each ref + subject in curriculum). |
| `publishAssessment` | super-admin only | draft → published after re-verifying every question still published. |
| `archiveAssessment` | editor/super-admin | status → archived. |
| `listAdminAssessments` | CMS caller (contributors see only own) | Bounded list (≤200 scanned, ≤50 returned), optional status filter. |
| `listAdminAttempts` | reviewer/super-admin | Recent attempts (≤200 scanned), optional status filter. |
| `getAdminAttemptDetail` | reviewer/super-admin | Attempt + answers for subjective grading. |
| `gradeSubjectiveAnswer` | reviewer/super-admin role (attempt owners can never call it — they lack the role) | Awards marks for one subjective item, recomputes totals/pass, awards perfect bonus when complete. |

## Assessments (student)

| Callable | Purpose |
|---|---|
| `listAvailableAssessments {topicId?, curriculumId?}` | Published assessments in the learner's eligible curricula (language-gated). |
| `startAssessment {assessmentId}` | Resume in-progress attempt or create snapshot attempt (sanitized questions, server order shuffled). Enforces maxAttempts + bonus entitlement. |
| `getAssessmentAttempt {attemptId}` | Own attempt state (questions/answers/marked) — owners only. |
| `saveAssessmentAnswers {attemptId, answers, markedForReview?}` | Bounded autosave; rejected after deadline/submission. |
| `submitAssessment {attemptId, answers?}` | Idempotent grading (objective now, subjective → pending_manual); awards rewards once. |
| `getAssessmentResult {attemptId}` | Results per policy: `full` includes correct answers + explanations; `score_only` totals only. |
| `listMyAttempts {status?, limit?}` | Own attempt history (≤50). |

## Gamification (student/admin)

| Callable | Purpose |
|---|---|
| `getGamificationSummary` | XP/level/coins/streak/goal/counters, badges (earned + definitions), rewards catalogue, entitlements, recent coin transactions. |
| `redeemReward {rewardId}` | Atomic debit + entitlement creation (duplicate-safe). |
| `listLeaderboard` | Scoped (board/grade/stream) top-N by XP; Classes 1–3 unavailable; display names only (first name/pseudonym). |
| `getGamificationConfig` | Super-admin only: rules/levels/badges/rewards constants for the admin settings view. |

Errors use standard callable statuses (`permission-denied`, `failed-precondition`, `invalid-argument`, `not-found`); the Next transport maps them to `functions/<status>` client codes. No endpoint accepts client balances, grades, or roles.
