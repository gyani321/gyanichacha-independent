# Curriculum Architecture (Phase 5B)

**Status:** Implemented emulator-first (2026-12-11). Administrative management for boards,
grade configurations, streams, subjects and curriculum relationships. No chapters, topics
or learning resources yet (later subphases). Competitive programs remain independent
future programs — never tied to school grade/board.

## 1. Collections (existing, extended — no duplicates)

| Collection           | Document ID                                                                                    | Key fields beyond Phase-2 seed shape                                                                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `boards`             | board `code` slug (seeded: `cbse`, …)                                                          | `code`, `nameEn/nameHi` (+ legacy `name`), `shortName`, `descriptionEn/Hi`, `category` (central/state/other), `region`, `isEnabled`, `status` (draft/published/archived), `visibility`  |
| `gradeConfigs` (new) | `{boardId}_g{grade}`                                                                           | `boardId`, `grade` 1–12, `displayOrder`, `labelEn/Hi`, `streamIds[]`, `status` active/archived                                                                                          |
| `streams` (new)      | stream `code` slug                                                                             | `nameEn/nameHi`, descriptions, `sortOrder`, `status` active/archived                                                                                                                    |
| `subjects`           | subject `code` slug (seeded: `cbse-mathematics`, …)                                            | `code`/`slug`, `name{en,hi}` + `nameEn/nameHi`, descriptions, `order`/`sortOrder`, optional legacy `boardId`, `status`, `visibility`                                                    |
| `curricula`          | deterministic `curr_{board}_g{grade}_{stream\|common}_{year}_{version}` (seeded IDs preserved) | `boardId`, `grade`, `streamId` (null ≤10), `academicYear`, `version`, `title/description {en,hi}`, `subjectIds[]`, `status` (draft/in_review/published/approved/archived), `visibility` |

All records carry server timestamps. Seeded `cbse` board, subjects and curricula are
untouched by admin creation (new records default to private drafts, invisible to students).

## 2. Backend operations (`functions/src/modules/curriculum/curriculum.ts`)

Reusable authorization: every callable is emulator-guarded and rechecks verified email +
active provisioned account + stored-role permission.

- Reads (`content.read`: super-admin/admin/editor/reviewer): `listBoards`, `listStreams`,
  `listSubjects`, `listGradeConfigs`, `listCurricula`, `getCurriculumRecord` — bounded
  pagination (≤50/page, search within fetched page documented in code).
- Writes (`content.write`: super-admin/editor only): create/update/archive/restore per
  entity. Admin role is read-only here; reviewer read-only — the 5A matrix is preserved.
- Integrity: slug IDs are immutable (strict schemas reject `code` changes and unknown
  fields); creation is transaction-guarded create-if-absent (concurrent duplicates → one
  winner, others `already-exists`); grade/stream rules enforced (stream required 11–12
  for curricula, forbidden ≤10); referenced boards/subjects/streams must exist and not be
  archived; archive is blocked while active curricula/configs reference the record;
  restore returns to draft/active. No hard deletes anywhere.
- Audit: every mutation writes an `auditLogs` entry in the same transaction.

## 3. Admin UI

Activated sidebar modules: Boards (`/admin/boards`), Classes & streams (`/admin/classes`
grade configs), Streams (`/admin/streams`), Subjects (`/admin/subjects`), Curriculum
(`/admin/curriculum`). Each: searchable/filterable list, add form, edit-in-place for
writing roles, archive with inline confirmation, restore. Read-only roles see lists
without write controls. Chapters/topics/videos/notes/question-bank/review/import/settings
remain labelled coming-soon.

## 4. Compatibility

- Onboarding validation and dashboard availability still use `src/config` (single source
  of truth for students); admin records do **not** auto-appear in onboarding/dashboards.
  Future database-driven selection must layer on this config, not bypass it.
- MVP content honesty unchanged: only CBSE 6–8 Maths/Science EN/HI is “available”;
  admin-created drafts are private and never exposed (rules: public reads require
  `published` + `public`).
- Student profiles are never silently altered by curriculum edits/archives.

## 5. Testing evidence

Integration (10 tests): permission boundaries (student denied, admin read-only, reviewer
read-only, editor writes), concurrent-duplicate single-winner, stream/grade validation,
reference checks, archive dependency guards + restore, audit entries, unpublished-record
exposure denial via rules. Browser drive 7/7 incl. real UI creation of board/subject/
grade-config/curriculum and mobile overflow 0. See `docs/PHASE_05B_REPORT.md`.
