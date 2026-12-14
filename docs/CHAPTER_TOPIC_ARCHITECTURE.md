# Chapter & Topic Architecture (Phase 5C)

Chapters/topics extend the seeded shapes (`title/descr {en,hi}`, `order`, `estimatedMinutes`,
`status`, `visibility`) with CMS fields: `code` (stable slug, unique per curriculum/chapter),
`chapterNumber`, `objectivesEn/Hi`, `prerequisites` (chapters), `difficulty` (topics).

- Callables: `listChapters/listTopics` (content.read roles + active contributors/reviewers),
  `createChapter/updateChapter/archiveChapter/restoreChapter`,
  `createTopic/updateTopic/archiveTopic/restoreTopic` (writes: `content.write`).
- IDs: `{curriculumId}--{code}` / `{chapterId}--{code}` — transactional create-if-absent.
- Guards: orphan topics rejected; archived parents reject children; chapter archive blocked
  while active topics exist. No hard deletes; archive/restore only; audit on every mutation.
- Denormalized refs (`boardId/grade/subjectId`) copied from the curriculum/chapter at creation.
- UI: `/admin/chapters`, `/admin/topics` with cascading Board→Curriculum→Chapter selectors
  (`CurriculumCascade`), chapter→topics deep link (`?chapterId=`), retry states.
- Indexes (existing): chapters (curriculumId, subjectId, status, visibility, order),
  topics (chapterId, status, visibility, order).
