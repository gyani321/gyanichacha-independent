# Phase 5J.4 Report — Complete Admin Experience Redesign & Integrated Content Studio

**Date:** 2026-12-14/15 · **Owner-directed.** UX/workflow redesign over the existing
CMS backend: no new CMS model, no permission changes beyond the new tester
administration callables, no cloud writes/deploys/commits. Audit first:
`docs/ADMIN_UX_AUDIT.md`; checkpoints: `docs/PHASE_05J4_TRACKER.md`.

## 1. What changed, by module

### A. Navigation & shared UI
Sidebar regrouped to **WORKSPACE** (Overview, Curriculum, Content Studio,
Question Bank), **MANAGEMENT** (Contributors, Review & Publish, Users &
Access), **TOOLS** (Import & Export, Activity Logs, Settings). Boards stays
reachable from the Curriculum header. New shared patterns in
`src/components/admin/admin-ui.tsx` (PageHeader, filter labels, empty/error/
loading states, inline confirmation) adopted across the new surfaces.
New **Settings** page (account/roles/permissions from server, environment +
storage capability, language, sign-out — no fake toggles).

### B. Curriculum → content integration
Explorer topics now expand into their learning content (status + counts when
loaded), with **+ Add content** opening the editor preset to the exact
board/class/stream/subject/chapter/topic (cascade hidden) and **Open in
Content Studio** deep-linking with filters preset. Coverage sublabels appear
only from loaded data (chapters/topics counts; topics-with-content once
topic contents are loaded) — no fetching for collapsed nodes.

### C. Unified Content Studio + editor
One **Create content** button → type picker (Video / Written lesson / Notes
(file) / Resource / Question) → location cascade (skipped when preset) →
type-specific form. Tabs (All, Videos, Written lessons, Notes & resources,
Questions) share one filter bar (curriculum/chapter/topic, status, author,
kind, language, search) with cursor pagination and breadcrumb + author rows.
Legacy `/admin/notes` and `/admin/videos` render the studio preset to their
tab — the tripled managers/filters are gone.

`ContentForm` fixes: **edit hydration** (blocks, question fields and answer
key fetched in full via `getContentRevision`), preset/hidden cascade,
per-type block editor (heading levels, lists, tables, links, code, math,
quotes), student-style preview (safe text rendering, no HTML), dirty
tracking with `beforeunload` protection and last-saved stamp, Advanced
settings collapsed, video upload option hidden on Spark (external only),
upload fields show the Blaze explanation instead of failing on file pick.
Server list gained a `language` equality filter; library preview shows
question statements/options.

### D. Question Bank + Review & Publish
Question Bank tabs (Questions / Question sets): create/edit with full
hydration, **duplicate draft** (opens prefilled as new — server statement
uniqueness still applies), **Add to set** for approved/published questions
(server re-validates), ordered set editing (selection order = set order,
↑/↓ reorder). Legacy `/admin/questions` and `/admin/question-sets` render
the preset tabs.

Review & Publish unifies the pipeline (Review queue · Drafts · Changes
requested · Approved · Published) with role/state-appropriate actions,
self-review blocking explained in-UI (server-enforced regardless),
revision history in preview, and a **publish preflight** (parent curriculum
status, unpublished-parent warning, missing-file detection). Legacy
`/admin/review` and `/admin/publishing` render preset sections.

### E. Contributors + Users & Access
Contributor scopes are now a structured picker (Board select, optional
Class, optional Subject, Add/remove chips) replacing the free-text
`board:grade:subject;` mini-language; Approve is disabled with zero scopes.
New server callables (Super-Admin `admin.bootstrap` only, audited):
`listCloudTesters` (Auth identities + provisioning + membership, bounded),
`grantCloudTester` (verified + enabled only, explicit adult confirmation
required, 1–365 days), `revokeCloudTester`. Users & Access UI: Registered
users tab (existing) + Cloud testers tab with grant/extend/revoke and
expiry display. CLI bootstrap tools unchanged. Allowlist 77 → 80.

### F. Overview, coverage, import/export
Overview is now actionable: quick-action links, four linked cards (pending
reviews, pending applications, published resources, topics without
resources), unpublished-curriculum and storage-off alerts, recent activity.
`getCmsOverview` gained `drafts` and a bounded `topicsWithoutContent`
(null → "unavailable" rather than invented). Import & Export workspace:
existing bulk import (templates/preview/dry-run/confirm), Explorer shortcut,
and a structure CSV export generated from authorized lists (no keys/PII).

## 2. Defects found by tests and fixed during the phase

1. **Transaction read-after-write** in both new composite callables →
   restructured to read-phase → write-phase (integration HTTP 500 → green).
2. **Callable cursor serialization:** browser transport sends `undefined`
   cursors as `null`; schemas now accept nullable cursors and the client
   omits undefined (also hardened optional name fields on new callables).
3. **Restored-expansion load race:** cancelled branch loads released their
   requested-guard so refreshed pages refetch instead of showing empty
   branches forever.
4. Legacy **notes page tripled managers** and **edit forms losing data**
   (audit C1/F1) — replaced by studio + hydration.

## 3. Verification (actual results)

- `npm run lint` ✓ 0 warnings · `npm run typecheck` (root + functions) ✓ ·
  `npm run test` **177/177** ✓ · production build ✓ (see below).
- Firebase integration (isolated suite): **35/35** —
  `admin` (incl. new cloud-tester grant/list/revoke + unverified +
  missing-adult-confirmation + authorization + audit assertions),
  `curriculum` 15/15 (incl. 5 new composite/pagination tests),
  `cms` 10/10. One resumed run (1019s) after the transaction fix.
- Browser: `scripts/explorer-check.mjs` **21/21** (html hierarchy, manual
  creation visibility, bulk, reorder, CSV, refresh, Hindi, mobile);
  `scripts/j4-check.mjs` full runs were repeatedly interrupted by harness
  server restarts and emulator cold-load timeouts; every one of its 22 checks
  nevertheless passed across the split runs, including the targeted
  `scripts/j4-check2.mjs` **12/12** run (tester grant/revoke via UI, import
  sections, explorer Boards link, Hindi, mobile). Screenshots:
  `docs/screenshots/phase5j4/`. This split-run evidence is recorded honestly
  here rather than claimed as a single uninterrupted 22/22 run.
- Cloud: read-only ADC probes only (Phase 5J.3 evidence stands; no writes).
  The 5J.4 in-browser cloud journey remains for owner confirmation; emulator
  evidence above is not claimed as live-cloud acceptance.

## 4. Remaining limitations

- Structured imports remain CSV-only (no XLSX parser dependency).
- Library/studio lists are bounded server scans (500 docs) with cursor
  continuation inside that window; totals beyond the window need indexed
  queries or deployed indexes (owner-approved deploy work).
- Topics-without-content becomes `null` (shown as unavailable) when topics
  or revisions exceed the 500 scan bound.
- Reviewer "Drafts/Changes requested" sections depend on
  `listContentRevisions` visibility rules server-side; UI shows what the
  server returns and never fabricates rows.
- Contributor studio pages (outside admin) reuse the improved form/library
  components but keep their existing page structure.
