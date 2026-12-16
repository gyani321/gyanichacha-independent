# Phase 6 Tracker — Complete Functional Student Learning System

Owner-directed 2026-12-15. No separate Phase 5K; essential Phase 5 regression
is folded into Checkpoint 5. No Blaze/deploy/cloud writes/commits.

| Checkpoint | Scope | Status |
| - | ----- | ------ |
| 1 | Backend architecture + authorized published-content delivery (`functions/src/modules/learning/`) | ✅ Done (integration 5/5 standalone) |
| 2 | Functional dashboards (4 themes, real data), My Subjects, chapters/topics | ✅ Done |
| 3 | Learning workspace + resource viewers (video/lesson/notes/assets) | ✅ Done |
| 4 | Progress model, bookmarks, Continue Learning, activity + study time | ✅ Done (backend CP1 + UI CP2–CP3) |
| 5 | 6K lifecycle integration test, Phase 5 regression, browser drives, final docs | ✅ Done (see PHASE_06_REPORT.md; cms-check studio step partial — recorded honestly) |

## Design decisions (recorded during inspection)

- **Content source of truth:** `publishedContent/{contentId}` is a metadata
  projection written transactionally at publish; bodies live on the published
  `contentRevisions/{revisionId}`. Student reads re-check revision
  `status === "published"` and contentId match on every request, so draft
  edits never leak and unpublish (projection deleted + status change) denies
  immediately.
- **Structure eligibility:** archived branches excluded at every level
  (board/gradeConfig/subject/curriculum/chapter/topic). Draft/active/published
  structure is eligible because the *content* publish gate is authoritative
  (existing `assertParentChainValid` rejects only archived) and live admin
  data uses those statuses. Aligns with CMS publish behaviour; no duplicate
  structure model.
- **Required resources (backward-compatible):** published `lesson` and
  `video` are required; `note`/`resource` are supplementary/optional;
  `question`/`question-set` are excluded from student learning until Phase 7
  (no answer keys ever served). Topic completion derives from required
  resources actually published for that topic; chapters/subjects derive
  upward. Empty topics/chapters never count complete.
- **Revision change:** completion is recorded against `completedRevisionId`.
  If the published revision changes, resource state returns to in-progress
  (history timestamps preserved) until re-completed.
- **Progress/bookmarks:** deterministic ids `{profileId}_{contentId}` in
  `learningProgress` / `learningBookmarks`; `learnerState/{profileId}` holds
  last location + measured active seconds (capped client-heartbeat deltas).
- **Queries:** equality-only + bounded in-memory sort (Spark-safe, no new
  composite indexes), explicit caps with `truncated` flags instead of silent
  truncation.

## Module map

6A backend (CP1) · 6B dashboards (CP2) · 6C subjects (CP2) · 6D chapters/topics
(CP2) · 6E workspace (CP3) · 6F viewers (CP3) · 6G progress (CP1/CP4) ·
6H bookmarks/continue (CP4, backend CP1) · 6I activity/profile (CP2/CP4) ·
6J navigation/UX (CP2–CP3) · 6K lifecycle (CP5 integration test) ·
6L Spark/perf (CP1 design + CP5 review) · 6M regression (CP5) · 6N tests (CP5)
· 6O docs (CP5).
