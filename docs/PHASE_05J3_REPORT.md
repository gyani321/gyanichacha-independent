# Phase 5J.3 Report — Academic Management UX Redesign & Persistence Fix

**Date:** 2026-12-13 · **Owner-directed.** Redesign of the Phase 5J.2 Curriculum Explorer
plus the missing-records root-cause fix. No Blaze, deployment, Storage, cloud writes,
database reset, or commits. Phase 6 not started.

## 1. Root cause of newly created records not appearing (Task 1)

**Records were persisted correctly; the explorer could not read them back on real
Firestore.** Evidence (read-only ADC probe against `gyanichacha-913e9`, 2026-12-13):

- Owner-created records exist today: `cbse_g1` (Class 1), `mp-state-board_g6` (Class 6),
  `mp-state-board_g4` (Class 4, with streams `science/commerce/humanities` pre-attached by
  the 5J.2 checkbox form — exactly the reported complaint).
- The branch-read queries used by the explorer — `where(boardId==) + orderBy(createdAt)`
  (gradeConfigs, curricula) and `where(curriculumId==) + orderBy(order)` (chapters) — fail
  on live Firestore with `9 FAILED_PRECONDITION: The query requires an index`. No composite
  indexes are deployed on the Spark project (remote indexes verified empty in Phase 5J).
- The emulator never enforces composite-index requirements, which is why the entire 5J.2
  emulator drive passed while cloud failed. The explorer's branch loader also swallowed
  the error (`catch` with no surface), so a successful creation was followed by a silent
  empty branch — “created but cannot locate it”.
- Draft/publication filters were **not** the cause: explorer reads pass no status filter and
  every read role sees drafts. Pagination (50) was a secondary risk, addressed below.

**Fix (no deploy needed):** all affected list handlers now use **equality-only queries with
bounded in-memory sort + cursor pagination** — `listGradeConfigs`, `listCurricula`,
`listPaged` (boards/streams/subjects), `listChapters`/`listTopics`, plus the same-shaped
sibling lists (`listContentRevisions`, revision history, review queue, published content,
contributor applications, notifications, admin users). Verified against live Firestore
read-only: where-only shapes succeed; the old shapes reproduce the exact failure.
Client loaders now drain cursor pages (bounded) instead of a single 50-record page, and
branch failures render an inline error with **Retry** instead of vanishing.

## 2. Interface redesign (Tasks 2–3, 5–7)

The two-panel workspace is replaced by a **full-width accordion hierarchy** in the same
route/component (`src/components/admin/curriculum-explorer.tsx`):

```text
CBSE
  Class 8
    Mathematics
      01. Rational Numbers
          Introduction
          + Add topic
      + Add chapter
    Science
    + Add subject
  Class 9
  + Add class
ICSE …
```

- Clicking a row expands/collapses; indentation + folder icons + disclosure arrows convey
  parentage. Search, expand-all/collapse-all, keyboard arrows, mobile layout preserved.
- **No details panel.** Each row carries only its contextual actions: `+ Add …` buttons and
  a `⋯` overflow menu (Edit, Bulk add, CSV import, Move up/down, Archive/Restore, View
  content). Creation/editing forms open **inline directly under the parent row** with only
  essential fields; Hindi/description/difficulty/objectives/year/version/display-order live
  under an **Advanced settings** disclosure. Slugs, parent ids, curriculum mappings, draft
  status, timestamps and creator are derived server-side — the UI never asks for them and
  the forms have no board/class/subject dropdowns.
- **Manual structure only — nothing auto-assigned:**
  - *Class:* pick a class number (display order auto = class number). **No stream controls
    anywhere in class creation.**
  - *Stream:* only on Classes 11–12 rows, an explicit **+ Add stream** action: associate an
    existing catalogue stream or type a new name. Nothing is pre-created or pre-selected.
  - *Subject:* type a name on the class/stream row. If an equivalent subject already exists
    in the catalogue, the form offers **Use existing subject** instead of duplicating.
    Creation+association is one transactional callable (below).
  - *Chapter/Topic:* title + auto-suggested number/order only.
- **After every successful creation:** authoritative response → affected branch refetched →
  ancestors expanded → new row highlighted (ring) and scrolled into view → success banner.
  Expansion persists in `localStorage`; selection persists in the URL, so records remain
  visible after refresh. **Failures** keep the form and input intact with a plain-language
  error and retry (verified with duplicate-class creation in the browser drive).
- Bulk chapter/topic entry and CSV import moved into the row overflow menus as inline
  panels under the subject/chapter row.

## 3. Backend operations (Tasks 5, 9)

Two new transactional callables (allowlist 75 → 77), both `content.write`-only, audited,
duplicate-safe, and returning the authoritative saved ids:

- **`addSubjectToCurriculum`** — find-or-create the catalogue subject (deterministic slug;
  equivalent-name reuse; different-subject slug conflict rejected) **and** find-or-create/
  append the curriculum mapping for the exact board+grade[+stream] scope in one
  transaction. Stream rules mirror `createCurriculum` (required 11–12, forbidden ≤10).
  Academic year defaults server-side (April-start logic) when omitted.
- **`associateStreamToClass`** — find-or-create the stream (same dedupe rules) and
  create/update the grade configuration’s `streamIds` union in one transaction.

No generic Firestore endpoint was added; contributor permissions unchanged; archive
dependency guards unchanged. Existing cloud records (including the odd Class-4 streams on
MP Board, created by the old form) are preserved and still render data-driven in the tree.

## 4. Verification (Task 10) — actual results

- `npm run lint` ✓ (0 warnings) · `npm run typecheck` (root + functions) ✓ ·
  `npm run test` **177/177** ✓ (incl. `collectPages` pagination tests, allowlist count
  77, staff-landing + badge tests) · `npm run build` ✓ (explorer EN/HI routes present).
- Firebase integration (isolated emulator suite, targeted files): **25/25 across the
  resumed runs** — `cms.integration` **10/10** in the combined run, and
  `curriculum.integration` **15/15** after fixes (below). The first combined run exposed
  a real defect in the new callables (transaction reads after writes → HTTP 500 on
  `addSubjectToCurriculum`/`associateStreamToClass`); both handlers were restructured to
  read-phase → write-phase and the curriculum suite then passed in full, including the 5
  new tests: stream association idempotency/dedupe, subject+curriculum atomic
  create/dedupe (repeat returns same ids, no duplicate subjectIds), catalogue reuse by id,
  authorization denial for students on both composites, and grade-config cursor
  pagination (page 1 → cursor → page 2 distinct records, correct order).
- Browser drive `scripts/explorer-check.mjs` (emulator-only synthetic fixtures):
  **21/21** — manual class → stream → subject (incl. reuse-offer on duplicate name, no
  duplicate node) → chapter → topic, each immediately visible under its parent with
  highlight/notice; duplicate-class failure keeps the form open with a plain-language
  error; bulk chapters via overflow menu; menu reorder persisted; CSV import via menu
  (preview → dry-run → confirm); records still visible **after browser refresh**
  (persisted expansion + branch reload); Hindi rendering; mobile 390px zero overflow.
  Screenshots: `docs/screenshots/phase5j3/`. Drive iterations also caught and fixed two
  real browser-only defects: callable-transport `undefined`→`null` cursor serialization
  (schemas now accept nullable cursors and the client omits undefined) and a
  restored-expansion load race (cancelled loads now release their guard and refetch).
- Cloud: **read-only ADC probe only**, run at start and end. Start: owner records
  `cbse_g1`, `mp-state-board_g6`, `mp-state-board_g4` present; old query shapes reproduce
  `FAILED_PRECONDITION`, equality-only shapes succeed. End: all records intact (counts
  grew only through the owner's own testing between probes: subjects 2→3, curricula 3→4,
  chapters/topics 0→1; users still 1). No cloud creation was performed or claimed; the
  in-browser cloud journey (sign-in → create class → locate it) remains for the owner to
  confirm, now that the index defect is fixed in code. `dev:cloud` loopback bind
  unchanged from 5J.2 (verified `127.0.0.1` listener + `GET /en → 200`).

## 5. Remaining limitations

1. CSV-only structured import (no XLSX parser dependency) — unchanged from 5J.2.
2. Chapter/topic URL deep links still cannot reconstruct unencoded ancestors after a full
   refresh (board/class/stream/subject restore exactly; expansion also persists locally).
3. Server list fetches are bounded at 500 documents per collection scan (admin scale);
   beyond that, pagination continuation still applies within the fetched window.
4. Reorder remains neighbour-swap via trusted updates (transient duplicate numbers possible
   mid-swap until retried).
5. Legacy academic pages remain reachable by URL (compatibility); redirecting them to the
   explorer is a later owner-approved cleanup.
