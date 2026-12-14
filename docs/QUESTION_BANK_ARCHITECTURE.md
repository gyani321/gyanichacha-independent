# Question Bank Architecture (Phase 5F)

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

UI: dynamic per-type form in `ContentManager` (option add/remove, correct radio/checkbox,
numeric/tolerance, fill-blank answers, model answer), library with type/status filters,
preview incl. authorized answer key. The student quiz engine/scoring/XP remain Phase 7.
