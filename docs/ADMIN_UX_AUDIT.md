# Admin UX Audit — Phase 5J.4 (source-inspected 2026-12-14)

Scope: every admin page under `src/app/[locale]/admin/**`, shared components in
`src/components/admin/**` and `src/components/cms/**`, services in
`src/services/cms/**` + `src/services/accounts/**`, and the server handlers behind them.
Severity: **H**igh (blocks/confuses the task), **M**edium, **L**ow.

## Navigation & shell (`admin-shell.tsx`, `config/admin-navigation.ts`)

| # | Finding | Sev |
| - | ------- | --- |
| N1 | Five groups / 13 items (`Overview`, `Academic management ×2`, `Content ×4`, `Workflow ×3`, `Users & contributors ×3`) mix *places*, *content types* and *tools* with no task order. Videos/Notes/Questions/Question-sets are four peer pages for one job (content). | H |
| N2 | Group/item labels are nouns without verbs or context (“Audit logs”, “Publishing”); “Classes & streams”-era labels were removed in 5J.2 but group names still read like legacy modules. | M |
| N3 | Shell header shows role + truncated UID (technical) permanently; environment badge is correct post-5J.2. No quick-create affordance anywhere in shell. | M |

Fix (5J.4): WORKSPACE (Overview, Curriculum, Content Studio, Question Bank) / MANAGEMENT
(Contributors, Review & Publish, Users & Access) / TOOLS (Import & Export, Activity Logs,
Settings). Curriculum item opens the Explorer; Boards remains reachable from Curriculum
page header + explorer. Legacy routes preserved.

## Overview (`admin/page.tsx` → `AdminOverviewView`, `getAdminOverview`/`getCmsOverview`)

| # | Finding | Sev |
| - | ------- | --- |
| O1 | 7 stat cards + a second CMS counts section (7 more) — counts without actions, the exact “excessive statistics cards” complaint. | H |
| O2 | No quick actions (create/review/manage links); pending applications buried as a number. | H |
| O3 | No “topics without learning resources” (not calculable from current counts) and no alerts (unpublished curricula, storage unavailable on Spark). | M |
| O4 | `synthetic: true` flag ignored by UI (mode-conditional notice added in 5J.2 mitigates copy). | L |

## Boards & legacy curriculum pages (`BoardsManager`, `ClassesManager`, …)

Boards page is serviceable (form + list + retry) but belongs to the Explorer workflow;
legacy managers (classes/streams/subjects/curriculum/chapters/topics) duplicate filter
bars and forms — kept for compatibility only, unlinked from nav since 5J.2. No action
needed beyond reachability from Curriculum.

## Curriculum Explorer (5J.2 two-panel → 5J.3 accordion)

5J.3 accordion is the right base. Remaining gaps addressed in 5J.4: topics did not show
their learning content inline (only via a menu panel buried in 5J.2; 5J.3 menu “View
content”), and no coverage counts. 5J.4 expands topic rows into their resources with
Add/Open actions and loaded-only coverage sublabels.

## Content pages — Videos / Notes / Questions (`ContentManager` ×1–3 per page)

| # | Finding | Sev |
| - | ------- | --- |
| C1 | **Notes page stacks three independent `ContentManager`s** (note, lesson, resource) — three identical “New Content” buttons, three search inputs, three status filters, no section headings. The owner's headline complaint. | H |
| C2 | Every manager repeats cascade dropdowns (curriculum/chapter/topic) even when the user arrived from a known location; no preset context is possible. | H |
| C3 | `ContentLibrary` filters: status + text only. Server supports curriculum/chapter/topic/contributor filters but UI exposes none; **language filter unsupported server-side** (schema has no `language` list param). | H |
| C4 | Library rows show title/type/date/status only — no academic breadcrumb, no author, no contributor filter. | M |
| C5 | Library reads a single 50-item page; `nextCursor` exists server-side but is neither typed in the client service nor used (“Load more” absent) → records beyond 50 silently invisible (same class of bug as 5J.3, bounded here). | H |
| C6 | All failures collapse to generic `loadError` (“Could not load…”) — no reason, no distinction permission vs network. Archive has no confirmation. | M |
| C7 | Preview renders blocks as plain paragraphs (headings/code/math/tables/lists lose structure); question preview doesn't show the statement/options at all (only the answer-key JSON when authorized). | M |

## Content form (`content-form.tsx`)

| # | Finding | Sev |
| - | ------- | --- |
| F1 | **Edit mode does not hydrate existing content**: blocks reset to one empty paragraph; question statement/options/answers start blank; difficulty starts empty. Editing a lesson/question effectively starts over — data-loss risk on save. | H |
| F2 | Cascade (3 dropdowns) always required, even when arriving from a topic; no preset/hide option. | H |
| F3 | Video “Upload” option offered on Spark; failure only appears after picking a file (capability check inside upload service). Should be hidden/disabled up-front with the Blaze explanation. Same for note/resource/lesson-image upload fields. | M |
| F4 | Lesson block editor: single-line inputs; list/table/link block shapes (items/rows/href/level in server schema) uneditable; no preview; no unsaved-changes protection; no last-saved indicator. | H |
| F5 | Technical fields always visible: Hindi title, description, difficulty, ownership — no Advanced grouping. Question type shown as raw `single_mcq` strings. | M |
| F6 | Success notice generic; submit-for-review button appears after first save but flow is easy to miss. | L |

## Question sets (`QuestionSetForm` in `content-manager.tsx`)

| # | Finding | Sev |
| - | ------- | --- |
| Q1 | Create-only: editing an existing set opens the create form blank (revision ignored) — duplicate-set risk. | H |
| Q2 | Selection is an unordered checkbox dump of approved/published questions (max 50, no order control, no search); set order = object iteration order, not curated. | M |
| Q3 | No “add this question to a set” action from the question row; duplication of draft questions absent. | M |

## Review & Publishing (`review-views.tsx`)

| # | Finding | Sev |
| - | ------- | --- |
| R1 | Two disconnected pages (queue vs publishing) for one lifecycle; no pipeline view (Drafts → Submitted → In review → Changes requested → Approved → Published). | H |
| R2 | Preview actions (Approve/Request changes/Reject) render for every previewed status — server enforces transitions, UI invites invalid clicks that fail generically. Self-review restriction invisible until failure. | M |
| R3 | Preview discards revision `history` returned by `getContentRevision` (fetched, unused); checklist is a bare label with no preflight (parent curriculum status, asset verification) before Publish. | M |
| R4 | Publishing confirmation is `window.confirm`; unpublish reason required (good) but no preflight summary. | L |

## Contributors admin (`contributors-view.tsx`)

| # | Finding | Sev |
| - | ------- | --- |
| U1 | **Scopes are a free-text mini-language** (`boardId:grade:subjectId; …`) typed by hand — the single most hostile form in admin. No pickers, no validation feedback until server rejects. | H |
| U2 | Approve button always enabled (even with empty scopes → server/generic error); status filter is a raw enum select; no content-activity counts per contributor. | M |
| U3 | Contributor studio (`(auth)/contributor/*`) reuses the same managers (C1–C7 apply there too, minus admin chrome). | M |

## Users & access (missing)

| # | Finding | Sev |
| - | ------- | --- |
| A1 | No UI for cloud tester membership: owner must run `scripts/grant-cloud-staging-tester.ts` in PowerShell per tester. Users page lists only provisioned `users` docs — unprovisioned Firebase identities (the ones needing grants) are invisible. | H |
| A2 | No expiry/renew/revoke surface despite `stagingTesters/{uid}` being the enforcement point on every cloud call. | H |

## Import (`import-view.tsx`, explorer CSV/paste)

Solid bones (templates, dry-run, idempotent confirm, formula-safe reports). Findings:
three separate import surfaces (Import page, Explorer CSV, Explorer paste) with no single
mental model (**M**); export entirely absent (**M**, added client-side for structure CSV);
type tabs expose raw internal ids in templates (acceptable for bulk ops, documented).

## Settings / account

No settings page exists; account hub (`/account`) is learner-facing. Admins needing
role/permission/environment info have only the shell header snippet. (**M** — 5J.4 adds a
minimal honest Settings: account + permissions, environment capabilities, language,
sign-out. No fake toggles.)

## Cross-cutting

- **Silent failures:** several loaders map every error to one generic string (library,
  review, contributors, cascade). Server messages (validation reasons) are discarded.
- **No shared patterns:** each view re-implements headers/filters/empty/error states
  slightly differently (5J.4 adds `admin-ui.tsx` patterns and adopts them in new surfaces).
- **Statuses** shown as raw enum strings in places (`draft`, `under_review`) instead of
  labels; `StatusBadge` exists but filters/options are raw.
- **Pagination:** library/forms cap at 50 silently (see C5); explorer fixed in 5J.3.
- **Mobile:** tables are flex lists (ok), but filter rows wrap heavily; cascade stacks
  full-width (acceptable). Verified per-surface in the drive.

## Priority order implemented in 5J.4

A. Navigation + shared admin UI patterns → B. Explorer topic content integration →
C. Unified Content Studio + editor fixes → D. Question Bank tabs + unified
Review & Publish → E. Contributor scope picker + Users & Access (tester callables) →
F. Overview actions/coverage, Import & Export workspace, Settings, final regression.
