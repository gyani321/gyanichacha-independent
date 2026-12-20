# Assessment Architecture (Phase 7)

## Phase 8.3 · Versioned definitions

A live assessment may have a private working definition. Publishing snapshots the validated configuration into `assessmentRevisions` and switches the active definition atomically. The first change to an older publication saves its prior definition where needed. New attempts store the assessment revision, grading settings, question revisions, points and expiry. For legacy attempts lacking these settings the server retains the original rules. A withdrawn or superseded question prevents fresh starts until the assessment points to a valid published revision. Active attempts and saved grades retain their historical inputs. [API](ASSESSMENT_API.md).

## Reuse map (nothing duplicated)

- **Questions** are existing CMS `question` content revisions (7 types). Answer keys stay in `questionKeys/{revisionId}` — never on the revision, never in `publishedContent`, never sent to students before the results policy allows.
- **Publication** reuses the CMS pipeline: a question must be an approved→published revision (`publishedContent` projection + revision still `published`) before an assessment may reference it. Assessments pin exact `revisionId`s, so later edits cannot change a running attempt's grading.
- **Learner resolution, eligibility, language gating, staging gate** reuse Phase 6 learning helpers (`resolveLearner`, `loadEligibleCurricula`, `languageAllowed`) and the shared backend gate (`assertBackendAccountAccess` via callables / Next route pre-checks).
- **Delivery transport** is the existing three-mode callable transport; new callables were added to the explicit Spark allowlist (113 total).

## Data model

`assessments/{id}` — definition: titleEn/Hi, kind (`practice|chapter_test|subject_test`), scope (`boardId, grade, streamId, curriculumId, subjectId, chapterId?, topicId?, language?`), `questions[]` ({contentId, revisionId, marks}), `maxMarks`, `passPercent`, `timeLimitSec|null`, `maxAttempts|null`, `negativePerWrong`, `resultsMode` (`full|score_only`), `bonusOnly`, `status` (draft|published|archived), createdBy/publishedBy.

`assessmentAttempts/{id}` — snapshot at start: sanitized questions (statement/options/types only — **no keys, no explanations**), `answers{}`, `markedForReview[]`, `manualMarks{}`, `startedAt`, `expiresAtMs|null` (server clock), `status` (in_progress|submitted|pending_manual|graded), `grading{scoreAwarded,maxMarks,objectiveMax,percent,passed,pendingManual,perQuestion[]}` (correct answers/explanations stored server-side at grading; exposed only under `full` resultsMode after submission), `lateSubmission`.

`xpEvents/{profileId}_{eventKey}`, `coinTransactions/{profileId}_{eventKey}`, `learnerDays/{profileId}_{IST-date}`, `achievements/{profileId}_{badgeId}`, `entitlements/{profileId}_{rewardId}`, counters on `learnerState/{profileId}` mirrored to `studentProfiles/{profileId}` totals.

## Grading semantics (`grading.ts`, pure)

Objective types graded deterministically server-side: single_mcq (exact option), multiple_mcq (exact set), true_false, numerical (tolerance), fill_blank (normalized accepted answers). Negative marking subtracts `negativePerWrong` per incorrect objective answer; totals floor at 0. `short_answer`/`long_answer` → `pending_manual` (no invented scores); a reviewer/super-admin grades via `gradeSubjectiveAnswer`, then pass/fail recomputes over all marks. Subjective-inclusive attempts report objective percent while pending.

## Attempt lifecycle & timer

Start → (optional resume of the single in-progress attempt) → autosave answers (debounced client-side, bounded server-side) → submit. Expired timed attempts reject further saves; submit after deadline grades only pre-deadline saved answers with `lateSubmission=true`. Duplicate submits return the stored grading and award nothing twice (event IDs). Max attempts enforced at start.

## Indexes / query cost

All queries are single-field equality + bounded limits with in-memory sort/filter (Spark-safe, deny-all rules compatible): assessments by status (≤200), attempts by profileId (≤200), published questions by curriculum/topic (existing bounds), leaderboard by boardId+grade (+stream) on `learnerState` (≤200). No composite indexes required for these shapes; the admin assessments by-status query is single-field. Documented residual: >200 published assessments for a board are truncated (admin list) — acceptable at current scale.
