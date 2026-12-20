# Student Learning API (Phase 6)

## Phase 8.3 · Reports and delivery

Only the active, entitled published projection reaches the learning workspace. Text notes and resources use the supported educational blocks. The authenticated `reportContent` operation accepts `kind` (resource, question or assessment), `contentId`, `revisionId`, `category`, optional `description` up to 600 characters, and the applicable `learnerId` and `attemptId`. Categories are `incorrect`, `answer`, `incomplete`, `broken`, `inappropriate`, `copyright` and `other`.

The server verifies entitlement or delivery in the caller's attempt. Success returns `{received: true}`. Duplicate reports return `already-exists`. Five accepted reports in the previous hour cause `resource-exhausted`. No student endpoint lists reports. [Moderation guide](CONTENT_MODERATION_GUIDE.md).

## Phase 8.1 · Membership and entitlements

Resource lists add locked. Locked titles can route to Membership. Delivery, progress, bookmark and resume paths use the [server access rules](ENTITLEMENT_SECURITY_MODEL.md).

All endpoints are trusted callables (emulator Functions / Next.js API on
Spark, allowlisted by exact name). Every handler calls `resolveLearner`
(see `STUDENT_LEARNING_ARCHITECTURE.md`): backend gate + verified +
provisioned + active + completed onboarding + guardian consent where
applicable. Optional `learnerId` is accepted **only** for guardian mode and
is re-authorized server-side; students passing another uid are denied.

Common errors: `unauthenticated`, `permission-denied` (suspended, other
learner, ineligible scope), `failed-precondition` (onboarding incomplete),
`not-found` (missing/unpublished/ineligible resource — no leakage),
`invalid-argument` (schema).

## Reads

| Callable | Input | Returns (bounded) |
| --- | --- | --- |
| `getMyLearningSubjects` | `{learnerId?}` | `{subjects[{subjectId, curriculumId, nameEn/Hi, chapterCount, publishedResourceCount, requiredResourceCount, hasPublishedContent, completedRequired, totalRequired, progressPercent, state}], truncated}` |
| `getSubjectChapters` | `{curriculumId, subjectId, learnerId?}` | `{subject, chapters[{chapterId, titles, description, order, topicCount, publishedResourceCount, hasPublishedContent, completedRequired, totalRequired, progressPercent, state}], truncated}` |
| `getChapterTopics` | `{chapterId, learnerId?}` | `{chapter{...subject context}, topics[{topicId, titles, description, order, publishedResourceCount, hasPublishedContent, completedRequired, totalRequired, state}], truncated}` |
| `getTopicResources` | `{topicId, learnerId?}` | `{topic{...chapter context}, resources[{contentId, revisionId, type, required, titles, description, language, difficulty, videoSourceType, hasExternalVideo, resourceKind, hasAsset, durationSec, readingMinutes, publishedAt, progressState, progressVideoPositionSec}], truncated}` — metadata only, no bodies |
| `getLearningResource` | `{contentId, learnerId?}` | Full published detail: sanitized lesson `blocks`, video `{sourceType, externalVideoId (YouTube only), durationSec, assetUrl (emulator signed URL only), requiresStorage}`, resource `{kind, assetUrl, requiresStorage, readingMinutes}`, `imageUrls` (emulator signed), `progress`, `bookmarked`, `navigation{previous/nextContentId, topicContentIds}`. Never includes contributor/reviewer/ownership/review fields or answer keys. |
| `getLearningDashboard` | `{learnerId?}` | `{profile{...academic}, subjects[], continueLearning, recentActivity[5], bookmarks[5], bookmarkCount, completedResourceCount, totalActiveSeconds, truncated}` — summary only, no bodies |
| `getLearningProgress` | `{contentId?} \| {topicId?} \| {}` | Single-resource record, topic aggregate, or all records (≤500 scan, `truncated` flag) |
| `listMyBookmarks` | `{subjectId?, learnerId?}` | Bookmarks newest-first with stored title snapshot + live `available` flag (revalidated per item) |
| `getContinueLearning` | `{learnerId?}` | `{continueLearning}` — last incomplete eligible resource, else most recent incomplete, else `null` |
| `getLearningActivity` | `{limit≤50, learnerId?}` | Recent progress joined with current titles/availability + `totalActiveSeconds` |

## Writes

| Callable | Input | Behaviour |
| --- | --- | --- |
| `updateLearningProgress` | `{contentId, action: opened\|checkpoint\|completed, videoPositionSec?, learnerId?}` | Transactional upsert of `learningProgress/{profileId}_{contentId}` + `learnerState` last-location. `opened` starts/in-progress (never completes); `checkpoint` throttled by client (15s) updates position/lastAccessed; `completed` stamps completion against the current published revision (first-completion history preserved; a later revision change returns the resource to in-progress). Completion transitions are audit-logged. |
| `createBookmark` / `removeBookmark` | `{contentId, learnerId?}` | Deterministic doc id; create validates eligibility + published revision now and stores a title snapshot; duplicate create is a no-op (`created:false`). |
| `recordStudySession` | `{seconds 1–45, learnerId?}` | Adds capped active seconds to `learnerState` (client sends 30s heartbeats only while visible+focused; lifetime cap 366 days). |

## Bounds

Curricula scan ≤51 by boardId equality; chapters/topics ≤201 per parent;
published ≤101 per topic / ≤501 per curriculum; progress/bookmarks ≤501.
Responses carry `truncated:true` instead of silently dropping results.
Ordering: chapters/topics by stored order; resources by `publishedAt` asc
then contentId.
