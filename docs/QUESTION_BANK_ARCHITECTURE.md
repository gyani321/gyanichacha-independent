# Question Bank Architecture (Phase 5F)

## Phase 8.3 · Editable questions and sets

[Publishing and revision rules](CMS_CONTENT_LIFECYCLE.md) cover all seven question types and ordered question sets. Editors hydrate the permitted question key separately. The server validates matching keys, academic association and marks. Assessment and set publishing require current published question revisions. Correcting a key produces a new version. Existing assessment attempts retain the originals. [Editing guide](CONTENT_EDITING_AND_REVISION_GUIDE.md).

Types: `single_mcq`, `multiple_mcq`, `true_false`, `numerical`, `fill_blank`, `short_answer`,
`long_answer` — validated by the shared pure validator (`functions/src/modules/cms/validate.ts`,
unit-tested): option counts, duplicate labels/ids, correct-option references, finite numeric +
tolerance, accepted answers, model-answer minimums, non-negative marks.

Storage split (answer-key protection):
- `contentRevisions/{id}` — statement (EN/HI), options (labels only), explanation, solution
  steps, difficulty, marks, minutes, tags, `statementHash` (normalized SHA-256).
- `questionKeys/{revisionId}` — correct option ids / boolean / numeric+tolerance / accepted
  answers / model answer. Client rules deny all access; callables return it only to
  owner/editor/super/reviewer preview paths. Student-facing delivery (Phase 6/7) must never
  expose it before authorized solution release.

Duplicate detection: normalized-statement hash within the same curriculum (exact/normalized
only — no semantic/AI claim). Question sets (`type=question_set`) reference approved/published
question **revisions** with per-item marks; `marksTotal` computed server-side.

## Phase 7.3 builder

Content Studio and Question Bank share QuestionBuilder. It uses the existing question type definitions, create/update services and validated revision storage. A batch is at most 20 rows, processed serially with an independent create request UUID and saved revision ID per row. An exact retry resolves to the same draft. A duplicate normalized statement from a different active content identity is refused. Review and submission remain separate per question. The statement query uses equalities, then filters archived matches inside the transaction. More than 200 matches fails explicitly.

The existing importer supports questions through CSV normalization or structured JSON and server dry-run validation. It has no XLSX workbook decoder. Keep using the supported templates. No second ingestion path was added. See [operator steps](ADMIN_CMS_GUIDE.md).
