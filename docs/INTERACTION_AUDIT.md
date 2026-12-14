# Interaction Audit — Phase 5B.1A (2026-12-12)

Static, source-based audit of navigation and interaction behaviour. No browser session was running,
so results describe code paths and guards, not a live click-through. Where live state matters, the
audit says what was and was not observed.

**Classification legend**

- **Working** — the control takes the user to the intended, implemented destination and the state
  handling is sound.
- **Broken** — the control/state does not work as intended or can fail permanently.
- **Incorrect navigation** — the control works mechanically but sends the user to the wrong place
  for their role/state.
- **Missing implementation** — the destination/action does not exist yet (and is not merely
  aspirational copy).
- **Intentional future placeholder** — deliberately disabled/labelled "Soon"; not a defect.
- **Unauthorized** — a control exposes a destination the current role cannot use (even if the
  server correctly denies the data).
- **Obsolete UI message** — copy that contradicts the implemented system.

## 1. Public site and previews

| Surface / control                                            | Destination or action                                                 | Classification                                           | Evidence / notes                                                                   |
| ------------------------------------------------------------ | --------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Header home link                                             | `/`                                                                   | Working                                                  | `site-header.tsx`                                                                  |
| Header Classes / How it works / Features / Parents / Premium | `/#classes`, `/#how-it-works`, `/#features`, `/#parents`, `/#premium` | Working                                                  | All section IDs exist in landing components                                        |
| Header Sign in / Start learning                              | `/login`, `/register` (signed out); both → `/account` (signed in)     | Working, with UX duplication                             | `auth-nav-links.tsx`; "Start learning" duplicating Account is intentional but weak |
| Mobile menu                                                  | Disclosure with all primary links, auth links, language switcher      | Working (mouse/touch/keyboard); **Broken** accessibility | Escape + initial focus only; no focus trap/inert background (F-12)                 |
| Language switcher                                            | Locale switch preserving path                                         | Working                                                  | `next-intl` navigation; no manual cookie write                                     |
| Landing hero / class explorer / theme cards                  | `/preview/class/{1…12}`                                               | Working                                                  | Static params; invalid grades 404                                                  |
| Preview CTA / final CTA                                      | `/preview`, `/#faq`                                                   | Working                                                  | `final-cta.tsx`                                                                    |
| FAQ                                                          | Native `<details>/<summary>`                                          | Working                                                  | `faq-section.tsx`; keyboard-native                                                 |
| Preview index                                                | Theme/class links                                                     | Working                                                  | `preview/page.tsx`                                                                 |
| Preview toolbar previous/next/select                         | Adjacent grade or class URL                                           | Working                                                  | Disabled spans at grades 1/12; select pushes route                                 |
| Preview toolbar info                                         | Modal with demo notice                                                | Working                                                  | `Modal` close + link back                                                          |
| Preview nav anchors                                          | `#overview`, `#subjects`, etc. per theme                              | Working                                                  | Each dashboard defines the anchors; same-page navigation                           |
| Preview footer                                               | `/preview`, `/`                                                       | Working                                                  | Synthetic notice always visible                                                    |
| Premium section                                              | No CTA                                                                | Intentional future placeholder                           | Honest "not enabled" copy; no dead button                                          |
| `/dev/firebase`                                              | Diagnostics/probe                                                     | Working (development only)                               | 404 in production                                                                  |

## 2. Authentication surfaces

| Surface / control                  | Destination or action                               | Classification                                                | Evidence / notes                                                                             |
| ---------------------------------- | --------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Login (email/password)             | `/account` when verified, `/verify-email` otherwise | **Incorrect navigation** for admins/editors                   | `login-form.tsx:56`; everyone defaults to `/account`                                         |
| Login (Google)                     | same                                                | **Incorrect navigation** for admins/editors                   | `login-form.tsx:69`; same default                                                            |
| `/admin/login`                     | `/admin` after success                              | Working                                                       | `LoginForm afterLoginPath="/admin"`                                                          |
| Register                           | Eligibility gate → account → `/account`             | Working for learners/parents; **Obsolete message** for minors | Minor panel says guardian onboarding "is coming soon" although parent-managed learners exist |
| Forgot password                    | Reset email flow                                    | Working                                                       | Auth emulator link flow                                                                      |
| Verify email resend / check        | Resend, refresh, continue, sign out                 | Working with edge case                                        | `status === "error"` shows "redirecting" forever (F-11)                                      |
| Verify email "Continue to account" | `/account`                                          | Working                                                       | Disabled unless fully authenticated                                                          |
| Sign out (account/verify/admin)    | `/`                                                 | Working                                                       | Clears Firebase session                                                                      |

## 3. Account and provisioning

| Surface / control                 | Destination or action                                            | Classification                                        | Evidence / notes                                     |
| --------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------- |
| Account profile rows              | Read-only identity details                                       | Working                                               | No sensitive data beyond own Auth profile            |
| Verify banner                     | `/verify-email`                                                  | Working                                               |                                                      |
| Provision as adult learner        | `requestAccountProvisioning("adult-learner")`                    | Working                                               | Server-only role assignment; existing docs unchanged |
| Provision as parent               | `requestAccountProvisioning("parent")`                           | Working                                               |                                                      |
| Provisioned parent panel          | `/onboarding`, `/dashboard`, `/parent`                           | Working                                               |                                                      |
| Provisioned student panel         | `/onboarding`, `/dashboard`                                      | Working, but **Obsolete UI message**                  | Body says "onboarding arrives in a later phase"      |
| Provisioned admin/editor/reviewer | Learner onboarding/dashboard links; raw role badge; student body | **Incorrect navigation** + **Missing implementation** | No admin link, no role-specific panel (F-03)         |
| Onboarding summary card           | Text only                                                        | **Obsolete UI message**                               | "Onboarding is coming soon" (F-09)                   |
| Logout / back home                | `/`, `/`                                                         | Working                                               | Busy state disables logout                           |

## 4. Onboarding

| Surface / control                               | Destination or action                                                         | Classification                                  | Evidence / notes                                               |
| ----------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------- |
| Pathway step                                    | School selected; competitive programs disabled with "Soon"                    | Working / **Intentional future placeholder**    | `onboarding-wizard.tsx`                                        |
| Board/class/stream/languages/preferences/review | `saveOnboardingProgress` per step                                             | Working                                         | Strict server validation; resumable                            |
| Back/next                                       | Wizard steps                                                                  | Working                                         | Busy state prevents duplicate submits                          |
| Parent learner selector                         | `?learnerId=` / first accessible learner                                      | Working                                         | Unauthorized learners never enumerated                         |
| No learners                                     | `/parent`                                                                     | Working                                         |                                                                |
| Consent/pending/declined/withdrawn              | Blocked panel                                                                 | Working for parents                             | `consentBlocked` is correct for guardian-managed learners      |
| Admin/editor/reviewer                           | Blocked as "Guardian consent is required" with `/parent` and `/account` links | **Broken** (message) + **Incorrect navigation** | `permission-denied` is reused for "role cannot onboard" (F-10) |
| Completion                                      | Summary + theme preview                                                       | Working                                         | Idempotent complete callable                                   |

## 5. Dashboard and parent area

| Surface / control                                                                 | Destination or action                    | Classification                                                                                              | Evidence / notes                         |
| --------------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Dashboard loading                                                                 | Skeleton                                 | Working                                                                                                     |                                          |
| Dashboard error                                                                   | Alert + "Try again"                      | Working                                                                                                     | `reloadKey` retriggers                   |
| Not provisioned / unverified / onboarding incomplete / consent / learner required | Specific blocked states with CTAs        | Working for learner/parent; **Broken** for admin (`forbidden` mapped to consent)                            | `personalized-dashboard.tsx:139-147`     |
| Learner switch (`?learnerId=`)                                                    | Refetch; clears prior data synchronously | Working                                                                                                     | Render-phase target key reset            |
| Open profile                                                                      | `/profile`                               | Working                                                                                                     |                                          |
| Parent dashboard loading                                                          | Skeleton                                 | Working                                                                                                     |                                          |
| Parent dashboard forbidden                                                        | `parentOnly` + back to account           | Working                                                                                                     |                                          |
| Parent dashboard load failure                                                     | **Broken**                               | `learners` stays `null`, so the loading branch persists and the error alert is never shown; no retry (F-08) |
| Add fictional learner                                                             | `createGuardianLearner`                  | Working                                                                                                     | Synthetic notice; idempotency key        |
| Synthetic verify                                                                  | `syntheticVerifyGuardian`                | Working (emulator-only)                                                                                     | Explicit dev copy                        |
| Grant / decline / withdraw consent                                                | Consent callables                        | Working                                                                                                     | Busy per action; notice/error            |
| Open learner dashboard                                                            | `/dashboard?learnerId=…`                 | Working                                                                                                     | Only for effective-access learners       |
| Profile: learner switch                                                           | `/profile?learnerId=…`                   | Working                                                                                                     | Disabled when no access                  |
| Profile: save / major-change confirm                                              | `updateAcademicPreferences`              | Working                                                                                                     | Confirmation step for board/grade/stream |
| Profile: admin/teacher                                                            | Consent block + `/onboarding` loop       | **Broken** + **Incorrect navigation**                                                                       | F-10                                     |
| Profile: back to dashboard                                                        | `/dashboard`                             | Working                                                                                                     |                                          |

## 6. Admin area

### 6.1 Shell

| Surface / control                                                       | Destination or action                                        | Classification                                                      | Evidence / notes                                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Sidebar Overview/Users/Boards/Classes/Streams/Subjects/Curriculum/Audit | Routes listed in `ROUTE_INVENTORY.md`                        | Working for super-admin; **Unauthorized** links for editor/reviewer | Nav is not filtered by `context.permissions` (F-04)                                       |
| Disabled modules                                                        | Chapters, videos, notes, questions, review, import, settings | **Intentional future placeholder**                                  | `<span aria-disabled>` + "Soon"                                                           |
| Collapse sidebar                                                        | Icon-only mode                                               | Working visually; **Broken** accessibility                          | When collapsed, links lose their text and icons are `aria-hidden`; no `aria-label` (F-12) |
| Mobile menu                                                             | Drawer                                                       | Working; accessibility gap                                          | No focus trap / Escape handling in the admin drawer                                       |
| Language switcher                                                       | Locale switch                                                | Working                                                             |                                                                                           |
| Logout                                                                  | Sign out → `/`                                               | Working                                                             |                                                                                           |
| Role display                                                            | Raw role + truncated UID                                     | Working                                                             | Useful for diagnostics                                                                    |
| Unauthenticated guard                                                   | `router.replace("/login")`                                   | **Incorrect navigation**                                            | Should go to `/admin/login` (or role resolver), preserving intent (F-05)                  |
| Verification-required guard                                             | `/verify-email`                                              | Working                                                             |                                                                                           |
| Denied panel                                                            | "Open account" only                                          | **Broken** UX                                                       | No sign-out/switch; stale session dead-ends (F-05)                                        |

### 6.2 Admin pages

| Surface / control                                | Destination or action     | Classification                                    | Evidence / notes                                                                   |
| ------------------------------------------------ | ------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Overview cards + recent activity                 | `getAdminOverview`        | **Broken** (continuous refetch)                   | `useAdminLoader` effect dependency is the inline loader (F-01); data still renders |
| Overview loading/error                           | Skeleton / alert          | Working apart from F-01                           | No retry                                                                           |
| Users role/status filters                        | `listAdminUsers`          | Working                                           | Filters reset the page                                                             |
| Users "Load more"                                | Cursor pagination         | Working                                           | Appends rows                                                                       |
| Users email exclusion                            | —                         | Working                                           | Server returns no emails; test-covered                                             |
| Audit list / load more                           | `listAdminAuditLogs`      | Working                                           |                                                                                    |
| Boards/classes/streams/subjects/curriculum lists | Search/status filters     | Working                                           | Bounded in-memory search documented                                                |
| Create/edit forms                                | `content.write` callables | Working for super-admin/editor; hidden for others | Permission-aware UI via `getAdminContext`                                          |
| Archive/restore                                  | Confirm → callable        | Working                                           | Audit entries                                                                      |
| Read-only role (`admin`/`reviewer`)              | No create controls        | Working but unexplained                           | A short "read-only role" note would reduce confusion                               |
| Editor/reviewer on Overview/Users/Audit          | Permission-denied alert   | **Unauthorized** / **Missing implementation**     | Their shell landing page is an error (F-04)                                        |

## 7. Obsolete UI messages

These strings contradict shipped emulator functionality. They are user-visible on public/auth pages.
`messages/hi.json` has parity keys; update both.

| Key                                               | Current gist                                                                  | Why it is stale                                                | Severity |
| ------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------- | -------- |
| `auth.account.onboardingTitle` / `onboardingBody` | "Onboarding is coming soon"; profiles/classes/guardians "next phase"          | Onboarding shipped in 4B.4                                     | Medium   |
| `auth.account.provisionedStudentBody`             | "Academic onboarding arrives in a later phase"                                | Onboarding is live                                             | Medium   |
| `auth.eligibility.guardianTitle` / `guardianBody` | Guardian onboarding "coming soon"; a parent "will be able" to create learners | Parent-managed learner creation/consent shipped in 4B.3        | Medium   |
| `home.features.items.dashboard.body`              | "Authenticated access comes later"                                            | Protected dashboards shipped in 4B.5                           | Medium   |
| `home.features.items.parents.body`                | "Planned summaries and consent controls"                                      | Parent dashboard/consent gates exist (emulator-only)           | Low      |
| `home.status` body + "Live accounts: Not started" | Stops at Phase 3/2                                                            | Phases 4B–5B implemented emulator-first                        | Low      |
| `home.faq` item 0                                 | "Accounts … still in development"                                             | Accounts/onboarding/dashboards are implemented (emulator-only) | Low      |
| `home.faq` parent-account item                    | "Parent accounts do not exist yet"                                            | Parent accounts/provisioning exist                             | Medium   |
| `home.parents` body/items                         | "planned parent view", "planned consent records"                              | Implemented in emulator, not yet public                        | Low      |
| `config/features.ts` comment/status               | "No … parent account exists yet"; dashboard `inDevelopment` with stale body   | Same as above                                                  | Low      |

Note: "not publicly available" framing is legitimate; "does not exist / comes later" is not.

## 8. Cross-cutting interaction findings

### 8.1 No unauthorized data flash, but navigation is role-blind

- Protected pages render skeletons during `initializing`, and callables never return protected data
  before authorization. No protected payload flash was found.
- `AuthNavLinks` intentionally renders signed-out links while initializing; that is a visual
  placeholder, not an authorization decision.
- The real problem is **where users are sent**, not what they can read: all roles land on
  `/account`, and non-learner roles are offered learner/parent CTAs that loop.

### 8.2 Loading / error / empty states

| Surface       | Loading  | Error                                    | Empty          | Retry                    |
| ------------- | -------- | ---------------------------------------- | -------------- | ------------------------ |
| Account       | Skeleton | Provisioning falls back to "unavailable" | —              | No explicit              |
| Onboarding    | Skeleton | Alert                                    | "No learners"  | Next/back retry possible |
| Dashboard     | Skeleton | Alert                                    | —              | **Yes**                  |
| Parent        | Skeleton | **Missing** (F-08)                       | Empty text     | No                       |
| Profile       | Skeleton | Alert                                    | —              | Save retry possible      |
| Admin shell   | Skeleton | Denied panel                             | —              | No                       |
| Overview      | Skeleton | Alert                                    | Empty activity | No; **refetch loop**     |
| Users / audit | Skeleton | Alert                                    | Empty text     | Manual filter/reload     |
| Curriculum    | Skeleton | Alert                                    | Empty text     | Manual                   |

### 8.3 Accessibility observations

- Skip link, landmarks, `lang`, labeled inputs and visible focus styles are present.
- Mobile menu: initial focus + Escape, but no focus trap or background inerting (F-12).
- Collapsed admin sidebar: icon-only links have no accessible name (F-12).
- Admin mobile drawer: no Escape handling/focus management.
- Table/list semantics are acceptable; decorative icons are hidden from assistive tech.

### 8.4 Dead or inert controls

No inert `<button>` without a handler and no `href="#"` placeholders were found. Disabled items are
either explicitly `aria-disabled` spans with "Soon" badges or disabled because the server role lacks
write permission. The absent admin entry point is a missing link, not a dead control.

## 9. Recommended journeys (target behaviour)

These prevent loops, repeated onboarding and wrong-role provisioning. They are proposals for the
stabilization work, not current behaviour.

### Adult learner

`register → verify → /account (provision adult) → /onboarding → /dashboard`
Returning: `login → /dashboard` when provisioned and onboarding is complete; `/account` only for
identity/settings. If onboarding is incomplete, land on `/onboarding` with a skip-to-account option.

### Parent / guardian

`register → verify → /account (provision parent) → /parent → add learner → synthetic verify →
consent → learner dashboard`
Returning: `login → /parent`; learner context stays in `?learnerId=`.

### Administrator / editor / reviewer

`/admin/login (or login → role resolver) → /admin` for super-admin/admin.
Editor/reviewer: `/admin` should either render a content-focused landing or redirect to their first
permitted module (Boards/Curriculum); Users/Audit/Overview links hidden or disabled with a reason.
Admins never see learner onboarding/dashboard/parent CTAs. Denied panel offers **Sign out** and
**Switch account**. Admin→student provisioning is not offered in the account flow; a separate
synthetic identity is used if a learner account is needed.

### Universal rules

1. One `resolveHome(account, onboardingState)` function drives login, header account link and guard
   redirects.
2. Route guards redirect to the user's home, not to a generic page.
3. Blocked states state the actual reason ("this area is for learners", "consent required for this
   learner", "your role is read-only") and offer the correct next action.
4. Role changes require a token refresh and an explicit re-check; sign-out clears client state.
5. No cross-role onboarding CTA ever links an administrator into the guardian-consent loop.

## Addendum — 5B.1C/5B.1D sprint outcome (2026-12-12)

Recommendations 1–5 above are implemented: centralized `resolveHome` drives login/header/guards;
blocked states name the actual reason with correct CTAs; no staff-to-consent loops. Browser
evidence: auth 15/15, onboarding 4/4, dashboard 14/14, parent 9/9, admin 8/8, curriculum 7/7,
overflow 84/84. Remaining intentional placeholders are clearly badged non-links. See
`docs/STABILIZATION_SPRINT_REPORT.md` and `docs/QA_TEST_RESULTS.md`.

## Addendum — Phase 5 CMS interactions (2026-12-12)

New CMS surfaces are navigable end-to-end through the website: contributor application →
approval → studio (video/PDF/lesson/question authoring with upload progress/cancel, previews,
draft/submit), reviewer queue → approve/request-changes/reject, publishing queue → publish/
unpublish-with-reason, bulk import (template → dry-run → confirm → results/failure CSV), and
grouped permission-filtered admin navigation. CMS browser drive (`scripts/cms-check.mjs`)
exercises the contributor journey; see `docs/PHASE_05_COMPLETE_REPORT.md` §11 for exact results.
Intentional placeholders remaining: none in CMS nav (all listed modules are implemented).
