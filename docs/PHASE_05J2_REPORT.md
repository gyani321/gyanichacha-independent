# Phase 5J.2 Report — Simplified Academic Management & Curriculum Explorer

**Date:** 2026-12-13 · **Owner-directed.** UX restructuring only: no Blaze, no deployment, no
Storage provisioning, no destructive Firestore changes, no authorization weakening, no commits.
Phase 6 not started. Companion drive: `scripts/explorer-check.mjs`; screenshots in
`docs/screenshots/phase5j2/`.

## 1. What changed

### Navigation (Task 1)
- Sidebar **Academic management** now contains exactly two entries:
  **Educational boards** (`/admin/boards`) and **Curriculum Explorer**
  (`/admin/curriculum-explorer`) (`src/config/admin-navigation.ts`).
- The six legacy routes (`classes`, `streams`, `subjects`, `curriculum`, `chapters`, `topics`)
  remain fully functional for compatibility/deep links; they are only removed from navigation.
- Boards page: every board row has **Open in Curriculum Explorer**
  (`/admin/curriculum-explorer?board=<id>`), which opens the explorer with that board
  selected and expanded.
- Staff without `admin.overview` (editor/reviewer) now land on the explorer
  (`adminLandingPath` + AdminShell redirect) instead of `/admin/boards`.

### Curriculum Explorer (Tasks 2–5, 8)
New two-panel workspace (`src/components/admin/curriculum-explorer.tsx` +
`curriculum-explorer-utils.ts`, route `src/app/[locale]/admin/curriculum-explorer/page.tsx`):

- **Left tree:** Board → Class → Stream (only when the class configuration/curricula define
  streams) → Subject → Chapter → Topic. Streams are derived from
  `gradeConfigs.streamIds` ∪ curriculum `streamId`s — never hardcoded per board or grade in
  the UI (the existing server rule “stream required for 11–12 curricula” is unchanged).
- **Right panel:** breadcrumb (clickable ancestors), entity details, child lists, contextual
  create/edit/reorder/archive actions, all inline — no page changes.
- **Lazy loading + caching:** boards/subjects/streams load once; grade configs + curricula
  load per expanded board; chapters per curriculum when a subject expands; topics per
  chapter; topic content revisions when a topic is selected. No collection is flattened or
  duplicated — the tree is a view over the existing normalized collections.
- **Subject node = (curriculum, subjectId).** Curricula remain the mapping records
  (board+grade[+stream]+year+version → `subjectIds`); a subject node carries its curriculum
  id, so multiple years/versions of the same class are preserved and labelled.
- **Subject panel = chapter index:** expand/collapse chapters, add/edit chapters, chapter
  numbering, topic numbering, up/down reorder (persisted through the trusted
  `updateChapter`/`updateTopic` callables as number swaps — no new callable), draft/published
  status badges, chapter search + expand/collapse all, archive/restore with the existing
  server dependency guards (chapter archive is blocked while active topics exist).
- **Contextual creation with preselected parents:** Board → add class (grade + streams) /
  edit board; Class → configure streams, create curriculum mapping or associate subjects
  (checkboxes; creates are draft mappings); Stream → edit stream, create/associate subjects
  for that stream scope; Subject → add/bulk/CSV chapters; Chapter → add/bulk topics, edit
  chapter; Topic → edit titles/order/difficulty/objectives, archive/restore, associated
  content list (content revisions for the topic, read-only here).
- **Keyboard:** rows are buttons; ↑/↓ move between visible rows, ←/→ collapse/expand.
  Selection is mirrored to `?node=` (and boards deep-link via `?board=`), so refresh/share
  preserves board/class/stream/subject selection. Chapter/topic deep links restore topic
  reads for that branch but cannot reconstruct ancestors that are not encoded in the key
  (documented limitation below).
- **States:** distinct loading (skeleton/`Loading…` row labels), empty (“Nothing here yet”,
  per-panel empty copy), permission (read-only notice when `content.write` is absent; forms
  hidden), error (root load failure panel with Retry, per-action save errors with duplicate
  detection). Responsive: tree stacks above details on mobile (verified 390px, no overflow).
- **EN+HI** throughout (`auth.explorer` namespace, parity-tested).

### Backward-compatible schema extension (Task 3)
Chapters already carried `subjectId` in seeded documents, but `createChapter` derived it
only from a curriculum’s singular `subjectId` field — multi-subject curricula therefore
produced chapters with `subjectId: null`, which cannot sit under a specific subject.
Phase 5J.2 adds an **optional** `subjectId` to `createChapter`/`updateChapter` and to the
chapter import row, validated server-side against the curriculum’s subject list
(`subjectId` field ∪ `subjectIds[]`). Existing clients that omit it behave exactly as
before. Explorer-created chapters/topics are pinned to the selected subject; legacy
null-subject chapters under multi-subject curricula surface in a clearly labelled
“Chapters without a subject” section with a one-click assign action, instead of appearing
under every subject. **Subtopics:** the schema has no subtopic level; topics remain leaves
and topic “outline (objectives)” lines (`objectivesEn/Hi`, an existing field) are edited
per topic. No new collection was introduced.

### Bulk entry (Task 6)
- **Paste chapters / paste topics:** one title per line, optional `English | Hindi`; live
  preview flags empty lines, in-batch duplicates and duplicates of existing titles before
  saving; sequential trusted creates with a created/failed report. Codes are slugified from
  titles and de-duplicated client-side; the server still enforces uniqueness transactionally.
- **Structured CSV import:** columns `chapterNumber, chapterTitleEn, chapterTitleHi,
  topicNumber, topicTitleEn, topicTitleHi, descriptionEn` (headers matched
  case/space-insensitively; numbers inferred when blank). Downloadable template, grouped
  preview with per-row errors, server **dry-run** before confirmation, then confirmation
  through the existing idempotent `importContentRows` job (chapters first, then topics
  referencing the created chapter ids). Imports always start as private drafts.
- **Server dry-run strengthened:** structure dry-runs (`chapters`/`topics`) previously only
  shape-validated; they now also verify parent existence (curriculum/chapter), subject
  membership and duplicate codes — still zero writes.
- **XLSX is not supported:** no safe spreadsheet parser dependency exists in the repo and
  none was added; the file input accepts CSV only (512 KB bound). The existing
  question-bank bulk import (`/admin/import`) is untouched.

### Contributor compatibility (Task 7)
No permission changes. The explorer sits behind the existing AdminShell gate
(`admin.access` via `getAdminContext`); contributors hold only `content.read` and therefore
cannot enter it — exactly as with the previous academic pages. All writes still require
`content.write` (super-admin/editor); contributors were never able to create
boards/classes/subjects/chapters/topics through callables (their authoring path is scoped
content revisions, unchanged), and no Curriculum Manager role was introduced. Read-only
staff roles (`admin`, `reviewer`) see the explorer without any mutation forms.

## 2. Environment indicators (Task 9) — root cause & fix

**Root cause:** stale hardcoded copy, not an environment mismatch. The admin shell always
rendered `t("devBadge")` = “Dev · emulator”, and the overview always rendered the
emulator-only `syntheticNotice`, regardless of the verified runtime mode.

**Fix:** `getEnvironmentBadgeKind()` in `src/lib/firebase/capabilities.ts` derives the badge
solely from the resolved Firebase mode/transport:

| Runtime | Badge |
| --- | --- |
| Local emulator (`dev:local`) | `Dev · Emulator` (warning) |
| Cloud Spark (`dev:cloud`, Next.js API transport) | `Cloud Dev · Firebase Spark` (success) |
| Future verified Blaze deploy (`cloud-functions` transport) | `Cloud · Firebase Functions` |

The overview notice is likewise mode-conditional: emulator keeps the synthetic-data notice;
cloud shows “counts reflect records in the live Firebase Spark project”. Unit-tested for all
three modes. Additionally, **`dev:cloud` now binds exclusively to `127.0.0.1`**
(`scripts/dev-mode.mjs` passes `-H 127.0.0.1`; verified live: listener `127.0.0.1:3002`,
`GET /en → 200`, startup log states the loopback bind).

## 3. Firebase confirmation + verification performed (Tasks 10–11)

- `npm run dev:cloud` used only for a loopback bind probe on port 3002 (health `GET /en → 200`,
  listener exclusively `127.0.0.1`). **No cloud mutations were performed** — no sign-ins,
  writes, deploys, resets or migrations against `gyanichacha-913e9`; existing IDs, mappings,
  the Super Admin account and the 18 reference records are untouched. No emulator process is
  required by cloud mode (the probe ran with the emulator suite also up on its own ports;
  cloud env enforcement rejects emulator variables in its own process).
- **Automated:** `npm run lint` ✓ · `npm run typecheck` (root + functions) ✓ ·
  `npm run test` **176/176** ✓ (incl. new explorer utils/navigation/badge tests and updated
  staff-landing expectations) · targeted Firebase integration **20/20**
  (`curriculum.integration` + `cms.integration`, isolated in-memory suite, 918s; includes
  chapter/topic/import paths) · `npm run build` ✓ (explorer routes for EN/HI).
- **Browser drive (`scripts/explorer-check.mjs`, emulator-only synthetic fixtures): 19/19 ✓**
  — bootstrap super-admin; create board/stream/subject/class-11 config; explorer deep link
  from `?board=`; emulator badge; collapsed sidebar (legacy entries gone); class → stream
  curriculum mapping created from the class detail with the stream preselected; subject
  chapter index; chapter created with subject preselected; **bulk paste chapters**;
  **chapter reorder persisted** (Linear Equations moved above Rational Numbers and verified
  in the reloaded list; also verified independently via trusted callables); chapter detail
  topics heading; **structured CSV import** (preview → dry-run → confirm → draft chapter
  created); Hindi rendering; mobile 390px zero horizontal overflow. Screenshots:
  `docs/screenshots/phase5j2/`.
- Drive defects found and fixed during this phase (app): wrong ancestor-key derivation for
  deep links (kind-aware `pathKeysFor`), chevron/row click now both select, plus drive-side
  race fixes (cold-callable waits). A backend defect was *not* found: reorder, subject
  pinning and import validation were verified server-side.

## 4. Known limitations

1. **XLSX import unsupported** (no parser dependency; CSV + paste cover the workflow).
2. **Deep-link restoration** is complete for board/class/stream/subject nodes; chapter/topic
   keys do not encode ancestors, so a refreshed chapter/topic link restores its data reads
   but the tree may not auto-expand to it. Subject/parent links (the Boards deep-link) are
   exact.
3. **List caps:** chapter/topic/curriculum lists inherit the existing callable page cap
   (50). A subject index beyond 50 chapters needs the existing pagination work; tree search
   covers loaded nodes (chapter search inside a subject covers its loaded index).
4. **Expand all** expands loaded branches and loads chapters for known curricula; it does
   not pre-load every topic (deliberately, to avoid unbounded reads).
5. **Reorder** is neighbour-swap (two trusted updates). A mid-swap failure can transiently
   duplicate a number until retried; numbers are display order only, no uniqueness is
   enforced server-side today.
6. **Cloud-mode badge** shows “Cloud Dev · Firebase Spark” from verified mode/transport
   flags; the in-browser cloud sign-in journey itself was not exercised in this phase (no
   cloud mutations without owner approval) — unit tests pin the derivation for all modes.
7. Legacy pages (`/admin/classes` etc.) remain reachable by URL for compatibility; consider
   redirecting them to the explorer in a later owner-approved cleanup.

## 5. Files changed

New: `src/app/[locale]/admin/curriculum-explorer/page.tsx`,
`src/components/admin/curriculum-explorer.tsx`, `…-utils.ts`, `scripts/explorer-check.mjs`,
`tests/config/curriculum-explorer.test.ts`, screenshots.
Edited: `src/config/admin-navigation.ts`, `src/lib/auth/resolve-home.ts`,
`src/components/admin/{admin-shell,admin-views,curriculum-views}.tsx`,
`src/lib/firebase/capabilities.ts`, `scripts/dev-mode.mjs`, `messages/{en,hi}.json`,
`functions/src/modules/cms/{chapters,imports}.ts`, tests (`resolve-home`, `cloud-spark`).
No rules, indexes, package manifests or version numbers changed. Nothing committed or pushed.
