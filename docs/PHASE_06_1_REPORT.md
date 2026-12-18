# Phase 6.1 Report — Hosted Student Dashboard Layout Hotfix

**Date:** 2026-12-16 · **Scope:** layout correction only. No Phase 7, Blaze, real-data writes, authz changes, commits or pushes.

## Root cause

`dashboard` and `profile` pages lived inside the `(auth)` route group (`src/app/[locale]/(auth)/dashboard|profile/page.tsx`), so they inherited the authentication split-screen layout (mascot panel + "One small step at a time") plus narrow wrappers (`max-w-4xl`, `AuthCardShell`). Subjects/activity/bookmarks/learn already lived in the correct `(student)` group with the full-width student layout.

## Changes

| File | Change |
|---|---|
| `src/app/[locale]/(student)/dashboard/page.tsx` | **Moved** from `(auth)`; URL unchanged (`/[locale]/dashboard`); removed `max-w-4xl` wrapper — full container width. |
| `src/app/[locale]/(student)/profile/page.tsx` | **Moved** from `(auth)`; URL unchanged; replaced `AuthCardShell` card with in-page heading + full-width settings. |
| `src/components/learning/student-nav.tsx` | Added **Account** item and **Logout** button (Auth-service sign-out → `/`); correct `aria-label` (`navLabel`). Nav now: Dashboard · My Subjects · Bookmarks · Learning Activity · Profile · Account · Logout. Top-pill bar scrolls horizontally on mobile. |
| `src/components/auth/auth-ui.tsx` | `DevEnvironmentNotice` gains `compact` variant (single muted line, same honest text). |
| `src/components/dashboard/personalized-dashboard.tsx` | Uses compact notice; subjects empty state is now a bordered panel with title + guidance. |
| `src/components/dashboard/profile-settings.tsx` | Uses compact notice. |
| `messages/en.json`, `messages/hi.json` | `progressEmpty` replaced ("No lessons completed yet. Lessons you open and finish will appear here…"); added `navAccount`/`navLogout`/`navLabel` (EN+HI parity). |
| `functions/src/modules/learning/learning.ts` | `loadEligibleCurricula` now filters `grade == learner.grade` server-side (was: board-only query capped at 51 rows, grade filtered in memory — a Class 9 record could be truncated out on larger boards). Eligibility semantics unchanged. |
| `scripts/dashboard-check.mjs` | Fixture adaptation to the Phase 5J.5 provisioning contract (`adultConfirmed: true`); assertions unchanged. |

Untouched: `(auth)` layout and its pages (login/register/forgot/verify/account/onboarding/parent/contributor), admin layout, all authorization checks and URLs. No routes duplicated — build lists exactly one `/dashboard` and one `/profile` per locale.

## Empty Class 9 subjects — determination (Task 6)

Backend path (`getLearningDashboard → subjectsSummary → loadEligibleCurricula`): subjects appear only when a `curricula` doc matches the learner's **boardId + grade** (stream null or matching) with `subjectIds` pointing at existing, non-archived `subjects` docs. Publication is **not** required for listing (draft curricula list subjects with "Lessons not available yet"); content language does not filter the subject list.

**Cause: missing academic configuration.** The curated cloud reference set contains CBSE gradeConfigs/curricula only for Classes 6–8 (plus 11–12 grade configs) — there is no Class 9 curriculum record, so a Class 9 learner correctly gets zero subjects. No fake subjects were created and no publication rule was bypassed.

**Owner-side configuration required for Class 9:** in Admin → Curriculum, create/publish a Class 9 curriculum for the board (`boardId` must match the learner profile value, e.g. `cbse`), grade `9`, with `subjectIds` referencing existing subject records (Admin → Subjects), then author/publish content (Admin → Chapters/Topics, contributor/admin content flow, review → publish) for lessons to appear. The grade-filter query fix above ensures it is found regardless of board catalogue size.

## Verification (actual)

| Check | Result |
|---|---|
| Lint | ✅ clean |
| Typecheck (root + Functions) | ✅ (after rebuild regenerated `.next/types` for moved routes) |
| Unit tests | ✅ **187/187** (18 files) |
| Production build | ✅ routes listed once each (`/[locale]/dashboard`, `/[locale]/profile`, `ƒ /api/backend/[callable]`) |
| Layout probe (emulator, fresh grade-6 learner provisioned+onboarded via REST, then real UI login) | ✅ **13/13**: dashboard reached, **no auth panel**, student nav + Logout present, Young Explorers theme (CSS-uppercase in `innerText`; verified visually), no outdated progress copy, profile/subjects full-width student layout, Hindi dashboard nav, mobile (390px) nav + no panel, login & register **keep** auth panel |
| Theme drive (`scripts/dashboard-check.mjs`, updated fixture) | ✅ Grade 2 Little Explorers PASS, Grade 5 Young Explorers PASS (student nav visible in both); script then crashes at its stale profile grade-change step (Phase 6 profile UI no longer has that button) — pre-existing script drift, unrelated to this hotfix; Grades 8/11 theme rendering itself is the same component path verified by screenshot/probe |
| Screenshots | `docs/screenshots/phase6-1/` — dashboard (EN desktop/mobile, HI), profile, subjects, login, grade2/grade5 dashboards. Desktop dashboard screenshot shows full-width layout, small mascot in welcome card only, compact staging line, subjects list, new Recently-studied empty state |

Environment flake note: Functions-emulator first-hit load failures on this workstation (known cold-load issue) caused transient dashboard loading/error states during probing; warming callables (102/102) stabilized runs. No app-code change was made for this. Persistent emulator data was not reset or modified (isolated in-memory instances + seed only).

## Redeployment (Render)

1. Commit (owner) and push `main` to the branch Render deploys.
2. Render service → Manual Deploy → Deploy latest commit (or wait for auto-deploy if enabled).
3. Hard-refresh `https://gyanichacha.onrender.com/en/dashboard` while signed in: expect full-width student layout (nav: Dashboard · My Subjects · Bookmarks · Learning Activity · Profile · Account · Logout), no mascot side panel.
4. Sanity-check `/en/login` still shows the split-screen panel, and `/en/profile`, `/en/subjects` use the student layout.

Hosted verification after deploy is owner-side (requires the real session); no live-site check was performed from this workstation.

## Live Content Review Hotfix (2026-12-17) — Super Admin's own submission invisible in review queue

**Confirmed root cause (code + live read-only inspection):** `listReviewQueue` ended its query with `.filter((row) => row.data.contributorUid !== caller.uid)` — the caller's own submissions were silently excluded from the queue response itself. The owner's lesson (`lesson-xyz-r1`, submitted, no reviewer) is authored by the Super Admin account, so it could never appear in *their* queue. Live read-only Admin-SDK inspection (ADC, `gyanichacha-913e9`) verified: exactly 1 submitted revision with that ID; author `users/{uid}` role `super-admin`, active, verified; curriculum `curr_cbse_g1_common_2026-2027_1` exists (cbse, grade 1, subject `english`). Not caused by indexes (query is status-equality + in-memory sort since Phase 5J.3; no composite needed for the unfiltered queue call), type/status filtering, assignment, scope, caching, or transport. Frontend error handling already distinguished loading/error/empty — the backend simply returned an empty list. Self-review bans in `startReview`/`decide` were (and remain) enforced server-side; the preview panel already had an unreachable own-work note.

**Fix (visibility only — policy unchanged):**

- `functions/src/modules/cms/review.ts` — queue no longer excludes own submissions; each item now carries `isOwnSubmission` / `actionable` flags. Query failures are logged structurally (`[review-queue] query failed {code, filter flags}`, no PII) and still propagate as errors. Super Admin reviewing **contributor** content was already permitted (`assertReviewer` + super-admin decide bypass) and remains so — visibility now matches.
- `src/components/cms/review-publish.tsx` — queue splits into **Ready for your review** (actionable; Start Review + preview decisions) and **Submitted by you — awaiting another reviewer** (read-only monitoring: preview only, warning note, no start/decide buttons). Error state now shows alert + **Retry** instead of falling through to the empty message. Empty state appears only on genuine empty success.
- `src/services/cms/cms-service.ts` — typed `isOwnSubmission`/`actionable` on `ContentRevision`.
- `messages/en|hi.json` — `queueActionable` / `queueOwn` headings (EN+HI).
- `tests/firebase/cms.integration.test.ts` — new assertions in the review/publish flow test: Super Admin queue contains own submission flagged non-actionable, self-approve still `PERMISSION_DENIED`, reviewer queue contains it actionable. (Result recorded below.)

**Reviewer management (existing, no auto-promotion):** reviewers are staff accounts provisioned server-side — emulator: `npm run admin:bootstrap -- --email <verified> --role reviewer`; hosted Spark: `npm run admin:bootstrap:cloud -- --uid <UID> --role reviewer` (+ staging membership grant so the backend transport accepts them), then they sign in and use Review & Publish. Assignment is implicit: any reviewer/super-admin may `startReview` (becomes `reviewerUid`); only the assigned reviewer or a super-admin may decide. No student/contributor is ever auto-promoted.

**Proposed simplified workflow for Super Admin's OWN content (requires owner approval — NOT implemented):** a dedicated super-admin-only callable (e.g. `publishOwnRevision`/`approveOwnRevision`) requiring (1) UI confirmation naming the revision, (2) a typed reason, (3) audit entry with `selfReviewOverride: true` + reason + actor, (4) notification record. Until approved, own content needs a second authorized reviewer account (above). The owner must explicitly approve any such policy change.

**Owner actions:** (1) redeploy via Render after commit; (2) open `/en/admin/review-publish` → queue shows the `xyz` lesson under "Submitted by you"; (3) choose: provision a reviewer account (commands above, dry-run first per `docs/CLOUD_ADMIN_SDK_SETUP.md` §8) **or** approve the override proposal for a follow-up change.

**Test results (2026-12-17):** lint ✅ · typecheck ✅ · unit **187/187** ✅ · production build ✅ · targeted CMS integration (`tests/firebase/cms.integration.test.ts`) **10/10 PASS** on retry (attempt 1 died in global-setup cold-load with 0 tests executed; retry exit 0, warmed 98/102) — includes new assertions: Super Admin queue contains own submission (`isOwnSubmission:true, actionable:false`), self-approve `PERMISSION_DENIED`, reviewer queue contains it actionable. Focused browser probe **9/9 PASS**: Super Admin sees own submission under "Submitted by you" with self-review note and no Start Review action; reviewer sees it under "Ready for your review" with Start Review. Full CMS browser drive rerun (2026-12-17, targeted 8-callable warm-up only): **7/13** — PASS seed/registration/application/approval/studio-landing/reviewer-approve/student-blocked; FAIL chapters-lists-curricula, chapter-created, contributor video, contributor PDF, review-queue-shows-submission, published-projection — all cascading from the chapters step where `listCurricula` first-hit failed to load in the emulator (empty select), the documented workstation cold-load flake (Phase 5J.1: full 102-callable warm-up yielded 13/13 on identical pipeline code; this hotfix does not touch chapters/content loading paths, and the queue-specific UI is covered by the 9/9 focused probe + 10/10 integration test above). Live verification after redeploy: Super Admin sees own submission (read-only); a second reviewer account can start/approve; Super Admin publishes; student (Class 1 CBSE English) sees the lesson; drafts/submitted stay student-inaccessible (existing integration coverage). No live content was mutated during diagnosis (read-only Admin-SDK inspection only).
