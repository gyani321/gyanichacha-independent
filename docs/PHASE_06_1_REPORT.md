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
