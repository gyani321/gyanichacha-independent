# Phase 5B Report — Curriculum Structure Management

**Date:** 2026-12-11
**Status:** Complete (emulator-only). Phase 5C not started; nothing deployed or committed.

## 1. Executive summary

Implemented administrative management for education boards, grade configurations, streams,
subjects and curriculum relationships on the existing collections — server-authorized
callables with the Phase 5A permission matrix preserved (writes: super-admin/editor;
reads: super-admin/admin/editor/reviewer), transactional slug-ID creation, archive guards,
audit logging, and bilingual admin pages. Seeded records and onboarding/dashboard behavior
are unchanged; new records start as private drafts invisible to students.

## 2. Implementation

- **Backend:** `functions/src/modules/curriculum/curriculum.ts` — list/get/create/update/
  archive/restore for boards, streams, subjects, grade configs and curricula. Strict zod
  schemas (immutable codes, unknown-field rejection), deterministic IDs
  (`{boardId}_g{grade}`, `curr_{board}_g{grade}_{stream|common}_{year}_{version}`),
  dependency checks (referenced records must exist; archive blocked by active references),
  restore-to-draft/active, audit entries in the same transactions.
- **Schema:** existing `boards`/`subjects`/`curricula` extended backward-compatibly;
  new `gradeConfigs` and `streams` collections (default-deny in rules); composite indexes
  prepared locally for users/gradeConfigs/curricula queries (not deployed).
- **UI:** `/[locale]/admin/boards|classes|streams|subjects|curriculum` activated in the
  sidebar (search, status filters, add/edit forms, archive confirmation, permission-aware
  controls, EN/HI). Chapters/topics/videos/notes/questions/review/import/settings remain
  coming-soon placeholders.

## 3. Validation results (2026-12-11)

| Check                                          | Result                                                                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                 | Passed (0 problems)                                                                                             |
| `npm run typecheck`                            | Passed (root + Functions)                                                                                       |
| `npm run test`                                 | Passed — **93 tests**                                                                                           |
| `npm run test:firebase:run`                    | Passed — **94 tests** (84 prior + 10 curriculum)                                                                |
| `npm run build`                                | Passed                                                                                                          |
| Browser drive (`scripts/curriculum-check.mjs`) | **7/7** — bootstrap, editor stream create, UI board/subject/grade-config/curriculum creation, mobile overflow 0 |
| Screenshots                                    | `docs/screenshots/phase5b/` (boards desktop/mobile, classes, curriculum)                                        |

Note: one intermediate run hit transient functions-emulator cold-start connection resets
after a workstation restart; suites were re-run green after emulator restart (recorded in
KNOWN_ISSUES #34 context). No test counts were inflated.

## 4. Limitations and remaining work

- No chapters/topics/concepts/resources/questions yet (later subphases); no content
  publishing workflow beyond status fields.
- Admin-created boards/subjects/curricula are drafts until a reviewed publishing step;
  onboarding/dashboards still read the static config (by design — see compatibility notes
  in `CURRICULUM_ARCHITECTURE.md` §4).
- Cloud deployment of rules/indexes/functions remains owner-gated (Blaze/ADC/App Check).
