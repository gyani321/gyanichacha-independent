# Learning Progress Model (Phase 6G/6H)

## Collections (all callable-only; Firestore rules deny client access)

### `learningProgress/{profileId}_{contentId}`

Deterministic id ⇒ idempotent upserts, safe under concurrent requests
(transactional read-modify-write).

| Field | Meaning |
| --- | --- |
| `learnerProfileId`, `contentId` | Owner (authoritative profile id — uid for adults, learnerId for guardian fixtures) + stable resource identity |
| `curriculumId`, `subjectId`, `chapterId`, `topicId`, `type` | Academic scope snapshot at write time (revalidated on read) |
| `state` | `in_progress` \| `completed` (absence of a doc = not started) |
| `publishedRevisionId` | Revision the learner last studied |
| `completedRevisionId` | Revision against which completion was recorded |
| `firstOpenedAt`, `lastAccessedAt` | Server timestamps |
| `completedAt` | Completion time for the *current* completed revision |
| `firstCompletedAt` | Earliest completion ever (history preserved across revisions) |
| `videoPositionSec` | Upload-video checkpoint (0–86400, int-validated); YouTube embeds do not report position, so it stays null there |
| `createdAt`, `updatedAt` | Server timestamps |

### `learningBookmarks/{profileId}_{contentId}`

Owner + contentId, type, academic ids, title snapshot (`titleEn/Hi` at
bookmark time — used only to label items whose content later becomes
unavailable), `createdAt`. Availability is always revalidated live.

### `learnerState/{profileId}`

`lastContentId/lastTopicId/lastChapterId/lastCurriculumId/lastSubjectId`,
`lastAccessedAt`, `totalActiveSeconds` (measured, capped).

## Completion rules

- **Required** resources: published lessons and videos. Notes/resources are
  supplementary (tracked, never required). Questions are excluded until
  Phase 7.
- **Resource complete** ⇔ progress state `completed` **and**
  `completedRevisionId` equals the currently published revision.
- **Topic complete** ⇔ it has ≥1 required published resource and all are
  complete (current revision). Empty topic = not complete.
- **Chapter/subject** aggregate completable topics/chapters only
  (`aggregateProgress`); percentages are `completed/total` counts, exposed
  as “X of Y completed” — never a mastery score.
- **Revision change:** publishing a meaningful new revision returns the
  resource to in-progress for aggregation (first-completion history kept in
  `firstCompletedAt`). In-progress work on other resources is unaffected.
- **Unpublish/archive:** progress records persist (history), but content
  access is denied and aggregates use currently published required sets.
- Opening a lesson/video marks `in_progress` only. Videos are never
  auto-completed on load; completion is always the explicit button
  (self-reported, distinguished from any playback evidence — upload-video
  checkpoints record position, not verified watching).

## Study time

Client heartbeat every 30s **only** while the workspace page is visible and
focused; server caps each delta at 45s and the lifetime total. Idle/hidden
time is therefore excluded as far as the client can know. It is labelled
“active learning time” and never implies attention/comprehension. If the
heartbeat cannot run, no time is recorded (never invented).

## Writes & cost

One transaction per explicit action (open/checkpoint/complete/bookmark);
upload-video checkpoints are client-throttled to ≥15s. No per-second
writes. Plays well within Spark free-tier quotas for classroom-scale use.
