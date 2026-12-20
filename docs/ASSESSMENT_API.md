# Assessment & Gamification API (Phase 7 callables)

## Phase 8.3 · Authoring and pinned attempts

Use `createAssessment` with a UUID `requestId` and `draftOnly: true` for an incomplete definition. Use scoped `listAdminAssessments` to load current and working versions for editing. Send `manageAssessment` an `assessmentId`, `expectedVersion` and one operation.

| Operation | Additional inputs and effect |
| --- | --- |
| `save` | Full `draft` and UUID `mutationId`. Reuse that UUID on a retry. |
| `publish` | Rechecks the grant, hold, grading rules, eligible current question revisions, private keys and marks. Snapshots a new publication. |
| `discard` | Removes the working copy of a live definition. |
| `restore` | Optionally select a historical `revisionNumber`. Creates editable work. |
| `unpublish`, `archive`, `release` | Require a reason. Only Super Admin releases a hold. |

Legacy publish/archive endpoints use the same operation path. New starts recheck delivery references. A resumed attempt uses its stored questions, deadline and marks. Reports reference the attempt and the delivered assessment or question revision. See [student API](STUDENT_LEARNING_API.md).

## Phase 8.1 · Membership and entitlements

See [API contracts](API_CONTRACTS.md). Assessment listings add locked. Check current access before starting, resuming, saving, submitting and reading results. Educational redeemReward requests include the offer version.

All operations are existing callable transports (emulator / Next Spark API / future Functions) with server-side auth, staging, and scope checks. Learner callables accept optional `learnerId` for guardian-managed learners (consent re-checked by `resolveLearner`).

## Assessments (admin)

| Callable | Caller | Purpose |
|---|---|---|
| `createAssessment` | editor/super-admin, or contributor within scope (`assertCanAuthorInCurriculum`) | Create draft referencing published question revisions (validates each ref + subject in curriculum). |
| `publishAssessment` | super-admin only | draft → published after re-verifying every question still published. |
| `archiveAssessment` | editor/super-admin | status → archived. |
| `listAdminAssessments` | Requires `content.read` (contributors see only own) | Bounded list (≤200 scanned, ≤50 returned), optional status filter. |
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
| `submitAssessment {attemptId, answers?}` | Late requests use saved answers. Replays return the stored grade. Subjective items await manual grading. |
| `getAssessmentResult {attemptId}` | Results per policy: `full` includes correct answers + explanations; `score_only` totals only. |
| `listMyAttempts {status?, limit?}` | Own attempt history (≤50). |

## Gamification (student/admin)

| Callable | Purpose |
|---|---|
| `getGamificationSummary` | XP/level/coins/streak/goal/counters, badges (earned + definitions), rewards catalogue, entitlements, recent coin transactions. |
| `redeemReward {rewardId}` | Atomic debit + entitlement creation (duplicate-safe). |
| `listLeaderboard` | Active, confirmed adult learners in Classes 4 through 12 can view their own academic group. Filters must match the stored profile exactly. Only eligible opted-in learners appear, with rank labels. |
| `getGamificationConfig` | Super-admin only: rules/levels/badges/rewards constants for the admin settings view. |

Errors use standard callable statuses (`permission-denied`, `failed-precondition`, `invalid-argument`, `not-found`); the Next transport maps them to `functions/<status>` client codes. No endpoint accepts client balances, grades, or roles.
