# Phase 6 Report — Complete Functional Student Learning System

**Date:** 2026-12-15 · **Status:** Complete (emulator-verified). No Blaze, no
deployments, no cloud writes, no commits/pushes. Phase 5K folded in as
regression scope (Module 6M). Architecture: `STUDENT_LEARNING_ARCHITECTURE.md`,
API: `STUDENT_LEARNING_API.md`, progress model: `LEARNING_PROGRESS_MODEL.md`,
student guide: `STUDENT_USER_GUIDE.md`, owner guide:
`PHASE_06_OWNER_TESTING_GUIDE.md`, matrix: `PHASE_06_TEST_MATRIX.md`.

## Checkpoint 1 — Backend (6A, 6G/6H backend, 6L design)

New module `functions/src/modules/learning/` (`learning.ts`,
`progress-model.ts`), exported and allowlisted (81 → 95):

`getMyLearningSubjects`, `getSubjectChapters`, `getChapterTopics`,
`getTopicResources`, `getLearningResource`, `getLearningDashboard`,
`updateLearningProgress`, `getLearningProgress`, `createBookmark`,
`removeBookmark`, `listMyBookmarks`, `getContinueLearning`,
`getLearningActivity`, `recordStudySession`.

- **Authorization (every handler):** backend gate → verified → provisioned →
  active → student-self or guardian-with-effective-consent → completed
  onboarding → academic chain (curriculum board/grade/stream, subject,
  chapter, topic) → published projection → revision still `published`.
  Client-supplied learnerIds are re-authorized; forged ids are denied.
- **Content:** metadata-only lists; bodies only in `getLearningResource`,
  loaded from the published revision and projected to safe fields (structured
  blocks with https-only links, YouTube id only, no contributor/reviewer/
  ownership/review data, no answer keys; questions withheld to Phase 7).
  Storage assets: 15-minute signed URLs in the emulator only after
  eligibility; Spark returns `requiresStorage` unavailable states.
- **Progress:** deterministic transactional upserts
  (`learningProgress/{profileId}_{contentId}`), revision-bound completion,
  first-completion history preserved, audit on completion transitions.
  Bookmarks idempotent with title snapshots + live availability flags.
  Continue-learning derives from learner state + progress. Study time is
  client-heartbeated (visible/focused, 30s) with server caps (45s/call).
- **Queries:** equality-only, bounded (51/101/201/501) with `truncated`
  flags, deterministic in-memory sorts — Spark-safe, no new indexes.
  Representative journey ≈ subjects (1 curricula query + subjects/chapters/
  published scans) + chapters/topics lazily per expansion + 1 detail read
  (projection + revision + siblings) + writes only on explicit actions —
  comfortably inside free-tier quotas at classroom scale; no per-second writes.
- **CMS fix (6K enabler):** a published revision can be superseded by a new
  draft revision; the published document is untouched until publish.
- **Rules:** `learningProgress`, `learningBookmarks`, `learnerState` added
  as explicit deny-all (callable-only).

## Checkpoint 2 — Dashboard, subjects, chapters/topics (6B–6D, 6J, 6I structure)

New `(student)` route group with wide layout + `StudentNav` (Dashboard /
My Subjects / Bookmarks / Learning Activity / Profile). Dashboard route
moved from `(auth)` to `(student)` (same URL).

- Dashboard keeps its blocked-state handling and theme header/palette, but
  subjects, progress, continue-learning, recent activity, bookmarks and
  completed counts now come from `getLearningDashboard`. Fictional XP/coins/
  level/achievements panels removed; study minutes shown only when measured
  (>0). Empty states for new students.
- My Subjects: catalogue-derived cards (icon by catalogue id/name keywords —
  no hardcoded subjects), chapter/resource counts, real progress bars,
  unavailable states, theme-aware card variants.
- Subject page: breadcrumbs, ordered chapters with progress, expandable
  topic lists (lazy per chapter), topic resource lists (lazy per topic),
  required/supplementary badges. Direct URLs are revalidated server-side.

## Checkpoint 3 — Workspace & viewers (6E, 6F)

- `/learn/[contentId]`: breadcrumb context via topic sidebar, title,
  type/required/state badges, primary viewer, topic lesson list sidebar
  (collapses below content on mobile), prev/next in published order.
- Lessons render structured blocks safely (headings, lists, tables, quote,
  code/math as text, https links) — no HTML injection surface.
- Videos: YouTube via `youtube-nocookie` iframe + external-link fallback;
  uploaded videos via `<video>` with throttled (≥15s) position checkpoints
  and resume; never auto-completed.
- Notes/resources: emulator signed-URL image/iframe rendering; Spark shows
  the honest storage-unavailable state. Little Explorers get larger controls.
- Bookmark toggle + explicit Mark-as-complete; opening marks in-progress only.

## Checkpoint 4 — Progress/bookmarks/activity/profile (6G–6I)

Backend in CP1; UI: Bookmarks page (subject filter, unavailable flags,
remove/resume), Activity page (recent lessons with dates/states, measured
active minutes with idle-exclusion explanation), profile unchanged except it
already revalidates scope through catalogue-backed preferences. No parent
email/dashboard work (deferred per spec).

## Checkpoint 5 — Integration, regression, docs (6K, 6L–6O)

- **6K lifecycle (integration, real callables):** editor authors lesson →
  reviewer start+approve → super-admin publishes → student sees subjects/
  chapters/topics/resources/blocks → bookmark (idempotent) → progress
  opened/in-progress/completed + topic aggregation → v2 draft invisible →
  republish serves v2 and resets completion → unpublish denies + bookmark
  flagged unavailable → remove bookmark. Cross-grade student, forged
  learnerId, suspended account, unauthenticated, and published-question
  denial also asserted.
- **6M regression:** auth drive 15/15 (register/verify/Google/auto-provision),
  onboarding drive 7/7, parent drive 10/10 (consent lifecycle retained),
  cms-check partial: contributor register→apply→Super-Admin approval ✓ and
  admin chapters ✓, then the contributor-studio video step timed out on
  functions-emulator cold loads (`getContributorProfile` first-hit failures —
  pre-existing flake also seen in summary §5J.4; recorded in the test
  matrix, not claimed as a pass). Staging tester expiry/revocation and full
  CMS/editor suites were not rerun this phase (5J.4 evidence stands;
  the publish/review path itself is exercised by the learning integration).

## Verification (actual, this workspace)

- `npm run lint` ✓ · `npm run typecheck` (root + functions) ✓
- `npm run test` **183/183** ✓
- Firebase targeted: learning **5/5** + onboarding **9/9** in one shared
  suite after cross-file catalogue-cleanup fixes ✓; provisioning, dashboard
  and consent-rules files passed in the preceding combined batch (32 passed;
  its 6 failures were onboarding files affected by learning-fixture catalogue
  pollution, fixed by fixture cleanup + authorization-before-validation
  ordering in `saveOnboardingProgress`, then re-verified 14/14 combined).
- Browser: learning **15/15** (`scripts/learning-check.mjs`, seeded fixture),
  auth **15/15**, onboarding **7/7**, parent **10/10**, cms partial (above).
- `npm run build` ✓ 182 pages (Next 16 Cache Components Suspense pattern
  applied to the new dynamic routes).

## Limitations / follow-ups

- Uploaded-file playback is emulator-only until Blaze Storage exists;
  YouTube position tracking is not available (explicit completion only).
- Bounded scans cap at documented limits with `truncated` flags; deploy-time
  indexed queries may replace them later (owner approval required).
- Per-grade browser captures for all four themes were not taken (unit-parity
  + grade-7 drive); archived-branch and hi-only-catalogue cases are
  code-covered but not browser-asserted — see `PHASE_06_TEST_MATRIX.md`.
- Live cloud acceptance remains owner-session work (approved adult staging
  only); nothing here was deployed or written to the real project.
