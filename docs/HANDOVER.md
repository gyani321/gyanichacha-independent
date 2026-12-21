# Handover — GyaniChacha

Phase 12 Android · Use the [verified APK](ANDROID_BUILD_GUIDE.md) and [device connection instructions](MOBILE_SETUP_GUIDE.md#native-client). Device acceptance pending.

Phase 12 · Start with [local setup](MOBILE_SETUP_GUIDE.md), [test evidence](PHASE_12_TEST_MATRIX.md) and [native gates](MOBILE_RELEASE_CHECKLIST.md). Preserve the uncommitted Phase 11 work. Do not publish, activate cloud services or create signing keys.

## Phase 11 · Production readiness

Start with the current recovery records, then review [owner actions](PRODUCTION_READINESS_CHECKLIST.md). Separate approval is required for staging, providers and DNS. AI 9.2 and 9.3 remain deferred. Stop before Phase 12. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Reporting and notifications

Read [the local report and owner verification instructions](PHASE_10_REPORT.md), [test matrix](PHASE_10_TEST_MATRIX.md) and [synchronized checkpoint](CHECKPOINT.md). Preserve all uncommitted work including Phase 9.1. No provider or scheduler has been activated. Phases 9.2 and 9.3 remain on hold by owner decision. Wait for separate authorization before Phase 11, any external activation or deployment.

## Phase 9.1 · Curriculum tutor

Local implementation and verification are complete. Preserve the working tree at the [checkpoint](CHECKPOINT.md). See [report](PHASE_09_1_REPORT.md), [reproduction and screenshots](PHASE_09_1_TEST_MATRIX.md) and [owner decisions before Phase 9.2](AI_PROVIDER_INTEGRATION_GUIDE.md). No real provider is connected. Hosted acceptance of previous phases remains separate. Do not start 9.2 or deploy without explicit approval.

## Phase 8.3 · Local verification complete, owner acceptance pending

Resume using [AGENTS.md](../AGENTS.md), [active task](ACTIVE_TASK.md), [checkpoint](CHECKPOINT.md), [next action](RESUME.md) and [verification log](TEST_PROGRESS.md). The working tree includes uncommitted 8.1, 8.2 and 8.3 work. HEAD alone is incomplete. Preserve the working tree.

For release, use the [owner procedure](PHASE_08_3_REPORT.md) and [test matrix](PHASE_08_3_TEST_MATRIX.md). Start with a read-only inspection of the four named titles. Do not mass-publish legacy material. Grant direct publication explicitly per approved contributor. The new [editing](CONTENT_EDITING_AND_REVISION_GUIDE.md) and [moderation](CONTENT_MODERATION_GUIDE.md) procedures supersede older mandatory review instructions. Keep staging adult-only, preserve current access policies and leave real payments disabled. Phase 9 awaits separate approval.

## Phase 8.2 · Local payment infrastructure

Read [Phase 8.2](PHASE_08_2_REPORT.md), [local verification](PHASE_08_2_TEST_MATRIX.md) and [owner decisions](BILLING_CONFIGURATION_REQUIREMENTS.md). Keep billing test settings out of hosted environments. The Phase 8.1 changes remain uncommitted. The ignored local archive .playwright/phase81-4b572cc.zip preserves all 55 pre-task file versions at the original HEAD.

## Phase 8.1 · Membership and entitlements

Start with [the report](PHASE_08_1_REPORT.md), [test matrix](PHASE_08_1_TEST_MATRIX.md) and [authoring guide](PREMIUM_CONTENT_GUIDE.md). Keep staging adult-only. Verify existing free learning before deliberately changing any hosted policy. Local fixtures must never be copied to hosted data. Owner live acceptance and Phase 8.2 approval are separate.

## Phase 7.3 · owner verification

Read [report](PHASE_07_3_REPORT.md) and [class setup](ACADEMIC_ONBOARDING.md). No deployment or backfill has occurred. Before any approved setup, compare the CBSE preview against the owner’s six reported gaps. Existing pending records can enter the [review workflow](CMS_CONTENT_LIFECYCLE.md) without recreation. If the hosted save error recurs after an authorized release, capture the status, operation, time and safe error reference only.


## Phase 7 · 2026-12-18

Resume from the [Phase 7 report](PHASE_07_REPORT.md). The assessment probe and new code remain uncommitted. Keep tests isolated from persistent data. The earlier phase notes below are historical.

## Phase 6.3B status (2026-12-18) — platform-wide redesign complete (not committed)

One cohesive design system now spans public, auth, student, contributor, and admin surfaces: brand palette aligned globally, `.platform-shell` compact scope, compact centered auth layout, student sidebar shell (Dashboard·Subjects·Bookmarks·Activity·Profile·Account·Logout + mobile drawer), contributor pages moved to a dedicated `(contributor)` shell (URLs unchanged), slimmer header/hero, theme-density dashboard grids, workspace breadcrumb. Zero new dependencies; backend/auth/APIs untouched. Verified: lint/typecheck ✓ · unit **187/187** · `build:hosted` **183 pages** ✓ · screenshots `docs/screenshots/phase6-3b/` (home EN/HI/mobile, login, onboarding, student dashboard/profile, contributor application). Docs: `PHASE_06_3B_REPORT.md`, `DESIGN_SYSTEM.md`, `UI_COMPONENT_SOURCES.md`, `UI_REGRESSION_TEST_MATRIX.md`. Owner: commit/push → Render deploy → verify home/login/dashboard/studio/admin. No Blaze/real-data writes/commits by agent.

## Phase 6.3A status (2026-12-18) — admin SaaS redesign complete (presentation only, not committed)

Admin shell rebuilt in AdminCN/shadcn patterns with **original code** (MIT sources consulted, nothing copied; no new dependencies): collapsible icon sidebar with subtle soft-purple active states, slim header with breadcrumb + account dropdown + compact environment badge, mobile overlay drawer. Scoped `.admin-shell` tokens apply the suggested purple/cream palette + compact radii inside admin only (student/public untouched). New shared `AdminTable` + `RowActionsMenu`; Overview compacted (real data only), Content Studio library is now a data table with overflow row actions, Review & Publish queue is tabular (hotfix split preserved), Users/Audit are tables, Explorer rows compacted with indentation guides, Contributors cards tightened. Verified: lint/typecheck ✓ · unit **187/187** · build ✓ · browser screenshots `docs/screenshots/phase6-3a/` (overview EN/HI/mobile+drawer, studio empty+populated, explorer, review-publish). No backend/auth/route/API changes; self-review policy untouched. Owner: commit/push → Render deploy → hard-refresh `/en/admin`. Full record: `docs/PHASE_06_3A_REPORT.md`.

## Live review-queue hotfix (2026-12-17) — Super Admin's own submission was silently filtered out

`listReviewQueue` excluded the caller's own submissions, so the Super Admin's submitted lesson
(`lesson-xyz-r1`, verified read-only in live Firestore) never appeared in their queue. Fix:
queue now returns own submissions flagged `isOwnSubmission`/`actionable:false`; Review & Publish
splits **Ready for your review** vs **Submitted by you — awaiting another reviewer** (preview-only,
self-review note, no actions); error state gains Retry (never shows "empty" on failure); structured
query-failure logging (no PII). Self-review bans in `startReview`/`decide` unchanged; Super Admin
reviewing contributor content already worked and still does. Verified: lint/typecheck ✓ · unit
**187/187** · CMS integration **10/10** (new queue assertions) · focused browser probe **9/9** ·
build ✓. Full CMS drive rerun again hit the workstation cold-load flake at the chapters step
(documented; previously 13/13 warmed). **Owner:** redeploy, then either provision a reviewer
(`admin:bootstrap:cloud --role reviewer` + staging grant, dry-run first) for own content, or
explicitly approve the proposed audited self-override workflow in `docs/PHASE_06_1_REPORT.md`
(live hotfix section) — not implemented without that approval. No live writes/commits by agent.

## Phase 6.1 status (2026-12-16) — student dashboard layout hotfix complete (not committed)

Authenticated `/dashboard` and `/profile` were inside the `(auth)` split-screen layout. Moved both
pages into the existing `(student)` group (URLs unchanged), removed narrow wrappers/AuthCardShell,
added Account + Logout to `StudentNav`, compacted the cloud notice on student pages, replaced the
outdated "later phase" progress copy (EN+HI), improved the subjects empty state, and fixed
`loadEligibleCurricula` to filter grade server-side. **Class 9 empty subjects = missing curriculum
configuration** (cloud reference set has Classes 6–8 curricula only; owner must create Class 9
curriculum + subjects in Admin — no fake data created). Verified: lint/typecheck ✓ · unit
**187/187** · build ✓ · layout probe **13/13** (dashboard/profile/subjects/Hindi/mobile full-width
student layout; login/register keep auth panel) · screenshots `docs/screenshots/phase6-1/`.
Redeploy: owner commits/pushes, Render deploys, hard-refresh `/en/dashboard`. Full record:
`docs/PHASE_06_1_REPORT.md`. No Blaze/real-data writes/commits made by agent.

## Hosted auth hotfix (2026-12-16) — deployed site returns 401 on backend calls

Live Render (commit 02544a8) logs users in but every backend call 401s with
no server log — the route swallowed all verification errors into a generic
401. Fix in this change set: staged classification in `verifyBackendToken`
(bad tokens stay generic 401; credential/IAM/init failures now return
generic 500-class + structured `backend-auth-failure` log with stage/SDK
code/correlation id), launcher preflight that parses the Render secret file
(JSON/PEM/project shape) and fails fast at startup, and unit tests (187/187).
Leading candidate root cause: malformed/incomplete hosted service-account
secret file (or its IAM token minting), previously indistinguishable from a
bad token. **Owner action:** commit/push, redeploy on Render, fresh login,
then check logs — a `backend-auth-failure` line (or clean 200s) confirms the
stage; if the secret file is the culprit, re-upload the complete SA JSON.
Full detail in `MVP_TEST_REPORT.md` (hotfix addendum).

## Phase 6.1 B1 closure (2026-12-16) — deny-all hosted rules verified

Owner confirmed deployed hosted rules are intentional deny-all. Verified by
evidence, not assumption: (1) source audit — no hosted workflow uses direct
client Firestore access (the two direct-access foundation services were dead
code imported by nothing and are now deleted; the diagnostics probe 404s in
production); (2) backend suites re-run in an isolated emulator configured
with the deny-all rules: **35/35 pass** (learning/provisioning/onboarding/
dashboard + new permanent `hosted-denyall.rules.test.ts` client-denial
suite); (3) local rules restored byte-identical afterwards. Added
`firestore.hosted.rules` (the only ruleset deployable to the hosted project)
and a warning header on the permissive local `firestore.rules`. Deployment
guide §4 now instructs keeping deny-all. No rules deployed, no cloud writes,
no commits.

## Phase 6.1 status (2026-12-15) — deployment-ready RC; owner approval checkpoint

Hosted Spark runtime added without touching the loopback-only `dev:cloud`:
`scripts/hosted-server.mjs` (fail-closed: staging pin, no emulator vars,
explicit Admin credentials, built `functions/lib` required) +
`npm run build:hosted` / `npm run start:hosted`, `GET /api/health`,
`render.yaml` (free plan, no secrets), `.env.hosted.example`. Verified
locally with real project config (read-only): build ✓, health/home/backend
200s, unauthenticated 401, ~130 MB working set (fits Render Free 512 MB
for demo traffic; cold-start sleep caveat documented). CMS regression
**resolved**: cold-load failures fixed via ContributorGuard/queue retries +
drive warm-up — `cms-check` now **13/13**. Fixes included: production CSP
now allows YouTube embeds; backend rate-limit key uses last XFF entry.
Deployed Firestore **indexes verified empty**; deployed **rules unverified**
(Rules API 403 — owner must export/compare in Console). **No commits,
pushes, deploys, IAM or DNS changes made.** Owner next steps (in order):
commit/push RC → create least-privilege SA + Render secret file → create
Render service → Firebase authorized domains → rules comparison → demo
content via CMS → verify on onrender.com (§5 of deployment guide) →
custom domain. Full instructions: `MVP_SPARK_DEPLOYMENT_GUIDE.md`,
`MVP_ENVIRONMENT_VARIABLES.md`, `MVP_TEST_REPORT.md`,
`MVP_KNOWN_LIMITATIONS.md`, `MVP_ROLLBACK_GUIDE.md`, `MVP_DEMO_CONTENT.md`.

## Phase 6 status (2026-12-15) — complete; students learn from real published content

New trusted backend module `functions/src/modules/learning/` (14 callables,
allowlist 95): subjects/chapters/topics/resources/dashboard-summary reads with
full parent-chain + published-revision revalidation, progress
(`learningProgress/{profileId}_{contentId}`, transactional/idempotent),
bookmarks, continue-learning, activity, capped study-time heartbeats.
Completion model: lesson+video required, notes supplementary, questions
withheld until Phase 7; revision changes require re-completion (history
kept). One backend fix: published revisions may now be *superseded by a new
draft* (published doc untouched until publish) enabling the 6K edit flow.
Frontend: new `(student)` route group (wide layout + student nav) with
functional dashboard (all 4 themes, real data only — XP/coins/achievements
removed), My Subjects, subject→chapters→topics, integrated workspace
(safe block rendering, YouTube-nocookie embeds, emulator signed files,
honest Spark storage states), Bookmarks, Learning Activity. Public
previews unchanged and synthetic. **Verified:** lint/typecheck ✓ · unit
**183/183** · learning integration **5/5** (real publish lifecycle) ·
drives learning 15/15, auth 15/15, onboarding 7/7, parent 10/10 ·
cms-check partial (contributor approval ✓; studio-video step timeout —
pre-existing emulator cold-load flake, recorded in `PHASE_06_TEST_MATRIX.md`).
No cloud writes/deploys/commits. Docs: `STUDENT_LEARNING_ARCHITECTURE.md`,
`STUDENT_LEARNING_API.md`, `LEARNING_PROGRESS_MODEL.md`,
`STUDENT_USER_GUIDE.md`, `PHASE_06_OWNER_TESTING_GUIDE.md`.

## Phase 5J.5 status (2026-12-15) — complete; signup is now one checkbox + verify

Register = name/email/password (show/hide) + single adult-confirmation
checkbox (no eligibility cards, no confirm-password, no remember-me);
login has no eligibility gate. Verification-send failures are surfaced
(was fire-and-forget). Verified adult learners **auto-provision** via the
trusted callable (server requires `adultConfirmed`, idempotent/type-locked,
claim-converging; contributor-purpose signups excluded so approval still
works), landing in onboarding without any account-type step. Cloud users
without staging membership see "Your account is verified. Access is awaiting
approval." Onboarding is **2 steps** (board/class + stream only when the
Firestore catalogue configures it, then languages; no defaults, no program
step) driven by the new bounded `getOnboardingCatalogue` callable
(allowlist 81) with backend association validation, completing straight to
`/dashboard`. Parent self-service signup UI is deferred; all consent
records/state machine/rules/synthetic fixture retained (existing parent
accounts unaffected). **Verified:** lint/typecheck ✓ · unit **180/180** ·
Firebase targeted **26/26** · build ✓ · drives onboarding 7/7, auth 15/15,
parent 10/10. No cloud writes/deploys/commits. Docs:
`SIMPLIFIED_AUTH_ARCHITECTURE.md`, `STUDENT_REGISTRATION_GUIDE.md`,
`FUTURE_PARENT_EMAIL_REPORTING.md` (assessed only).

## Phase 5J.4 status (2026-12-15) — complete; admin reorganized around daily work

Sidebar regrouped to WORKSPACE (Overview/Curriculum/Content Studio/Question Bank),
MANAGEMENT (Contributors/Review & Publish/Users & Access), TOOLS (Import & Export/
Activity Logs/Settings); legacy routes preserved as presets. Content Studio unifies
videos/lessons/notes/resources/questions with shared filters + pagination;
ContentForm gained edit hydration, preset context, block editor + preview, unsaved
protection, Spark upload gating. Explorer topics expand into learning content with
preset Add/Edit. Question Bank tabs (duplicate drafts, add-to-set, ordered sets);
Review & Publish unified with preflight + history. Contributor scopes are now a
structured picker (no free-text). New Super-Admin tester callables
(`list/grant/revokeCloudTester`, allowlist 80) power Users & Access — grant needs
explicit adult confirmation + verified identity; membership grants no role.
Overview is actionable (quick actions, pending queues, topics-without-resources
from bounded server scan, alerts). **Verified:** lint/typecheck ✓ · unit **177/177** ·
Firebase targeted **35/35** · build ✓ · browser evidence across split drives
(explorer 21/21; j4 surfaces incl. tester grant/revoke 12/12 targeted run).
No cloud writes/deploys/commits. Next: Phase 5J.5 simplified auth (see
`docs/AUTH_AND_ONBOARDING_AUDIT.md`).

## Phase 5J.3 status (2026-12-14) — complete; records created in cloud are now visible

**Root cause (verified read-only on live Spark):** newly created classes *were* persisted
(`cbse_g1`, `mp-state-board_g6/g4` present), but explorer branch reads used
`where + orderBy(different field)` queries requiring composite indexes that don't exist on
Spark (`FAILED_PRECONDITION`); the emulator never enforces this and the loader swallowed
the error. Fixed in code (equality-only queries + in-memory sort + cursor pagination in
all affected list handlers — no deploy needed) and per-branch Retry errors now surface.
**UX:** two-panel explorer replaced by a full-width accordion (folder rows, inline
essential-only forms under each parent, Advanced settings collapsed). Manual creation only:
class = number pick (display order auto, **no stream controls**), streams only via explicit
**+ Add stream** on Classes 11–12, subjects typed by name with catalogue-reuse offer via new
transactional `addSubjectToCurriculum`/`associateStreamToClass` (allowlist 77). Creation
reveals + highlights + scrolls to the new row; expansion persists locally + URL selection;
failures keep form input with plain-language errors. **Verified:** lint/typecheck ✓ ·
unit **177/177** · Firebase targeted **25/25** (curriculum 15/15 incl. 5 new composite/
pagination tests; CMS 10/10) · build ✓ · browser drive **21/21**
(`scripts/explorer-check.mjs`; screenshots `docs/screenshots/phase5j3/`). Cloud untouched
except read-only ADC probes (owner records intact; counts grew only via owner testing).
No Blaze/deploys/commits. Phase 6 not started.

## Phase 5J.2 status (2026-12-13) — complete; Super Admin manages academics from one page

Academic sidebar collapsed from seven entries to **Educational boards** + **Curriculum Explorer**
(`/[locale]/admin/curriculum-explorer`). Legacy academic routes remain functional. The explorer
composes the existing trusted callables only (lazy tree Board→Class→Stream-if-configured→Subject→
Chapter→Topic, contextual inline CRUD/reorder/archive, paste-bulk + structured CSV import with
dry-run; drafts only; XLSX unsupported). Backend additions are backward-compatible only: optional
server-validated chapter `subjectId` and stronger structure-import dry-run validation. Environment
badge/overview notice now derive from verified runtime mode (cloud Spark no longer shows emulator
copy) and `dev:cloud` binds `127.0.0.1` exclusively (verified live, port 3002 probe, GET 200).
**Verified:** lint/typecheck ✓ · unit **176/176** · targeted Firebase **20/20** · build ✓ ·
browser drive **19/19** (`scripts/explorer-check.mjs`; screenshots `docs/screenshots/phase5j2/`).
**No cloud mutations** (no sign-ins/writes/deploys against `gyanichacha-913e9`), no Blaze, no
commits. Known limits: XLSX unsupported; chapter/topic URL deep links don't reconstruct ancestors;
50-record list caps inherited. Phase 6 not started.

## Phase 5J.1 status (2026-12-13) — complete; live activation pending owner ADC/applies

Trusted Next.js backend (`POST /api/backend/<callable>`) verifies ID tokens (Admin SDK,
`checkRevoked=true`, project-pinned) and invokes the **same** canonical handlers behind an explicit
allowlist (75 allowed / 2 storage-gated / 6 hard-denied incl. synthetic+guardian); typed transport
(emulator / Next API / future Functions) wired through all services; route-level staging/suspension
pre-checks added. **Verified:** lint/typecheck ✓ · unit **165/165** · full Firebase **104/104** ·
CMS browser drive **13/13** (after emulator warm-up; initial 6/13 was cold-load flake, root-caused) ·
build ✓ · route authorization probe (401 invalid/revoked, 404 denied/unknown, 200 public) ✓.
**Windows `dev:cloud` blocker fixed:** `spawnSync npm.cmd EINVAL` → `cmd.exe /d /s /c` in
`scripts/dev-mode.mjs` with exposed error details; verified startup + health 200 with no emulator
listeners. `0xC0000409` recurred once during drives (no data loss; persistent data untouched).
**Owner activation (exact PowerShell, dry-run first):** `docs/PHASE_05J1_REPORT.md` §8 — ADC login →
membership → reference init → Super Admin bootstrap → `npm run dev:cloud` → sign in → `/en/admin`.
No Blaze/deploys/remote writes/commits occurred. Phase 6 not started.

## Phase 5J status (2026-12-13) — code complete (Spark, no Blaze); owner manual verification pending

Owner postponed Blaze (₹3,000 prepayment). Real Auth + Firestore client on `gyanichacha-913e9`;
typed capabilities fail closed for Functions/Storage; verified users park at the restricted cloud
account hub with zero Functions calls. Backend gate split done (default-deny `stagingTesters/{uid}`;
synthetic fixture stays emulator-only); Functions prepared for asia-south1 (not deployed); dry-run
cloud reference-data + admin tools built (not executed remotely). **Cloud-verified read-only:**
default DB present, remote indexes empty, `cloud:verify` → `permission-denied` (reachable).
**Locally verified:** lint/typecheck ✓ · unit **155/155** · targeted Firebase **21/21** · build ✓.
**Pending owner:** Console Auth providers + Task-13 manual battery, remote-rules inspection,
rules/reference apply approvals, ADC. Full record: `docs/PHASE_05J_REPORT.md`; upgrade path:
`docs/SPARK_TO_BLAZE_UPGRADE.md`. No billing/deploys/remote writes/accounts/commits/pushes occurred.
**Next:** owner runs the manual battery, then decides on rules deployment approval. Phase 6 not started.
**Current phase:** Phase 5 (5C–5I) multi-user educational CMS **complete**
(`docs/PHASE_05_COMPLETE_REPORT.md`, `docs/CMS_ARCHITECTURE.md`). Emulator-only; website-managed
chapters/topics/videos/notes/questions/review/publishing/import/contributors. Phase 6 not
started — do not begin without explicit owner approval.

Combined stabilization sprint (owner-approved 2026-12-12): **5B.1C → 5B.1D → 5B.1E** executed
sequentially. Tracker: `docs/SPRINT_TRACKER.md`.

## Phase 5 (5C–5I) status (2026-12-12) — complete at v0.12.0 (see `docs/PHASE_05_COMPLETE_REPORT.md`)

- **CMS live in emulator:** chapters/topics CRUD; contributor apply→approve(scope)→studio;
  video (upload-verified MP4/WebM + YouTube ID links), PDF/image notes, structured lessons,
  questions (7 types, separated answer keys), question sets; review (assigned, no self-review),
  super-admin publishing + projection; CSV/JSON bulk import (dry-run/idempotent); notifications;
  CMS overview counts. 38 new callables (83 total). Website-only operation (no Console needed).
- **Verified (final closure re-runs, 2026-12-12):** lint ✓ clean · typecheck ✓ · unit
  **142/142** · Firebase **104/104** (704s; attempt 1 crashed `0xC0000409` in warm-up, retry
  green) · build ✓ 149 pages · **CMS browser drive 13/13** (register→apply→approve→studio→
  video/PDF→start review→approve→publish→projection, all via UI; see report §11).
- **Drive-closure fixes (script only, no product changes):** approval scope subjectId must be
  `cbse-mathematics` (seeded `subjectIds`); seeded curricula restored via idempotent
  `firebase:seed` after restart loss; drive now does Start-review before Approve and accepts
  the publish confirm dialog (BUG-17…19).
- **Persistence:** manual backup `2026-12-12T15-13-40-145Z-phase5-drive-complete-manual`;
  persistent suite **stopped cleanly** for isolated tests; `current/` valid (doctor: ready).
  Resume: `npm run firebase:emulators` + `npm run dev:local` (if Functions 404 on first load,
  touch `functions/src/index.ts` mtime to trigger watcher reload).
- **Known limits:** recurring `0xC0000409` environment crash (BUG-20; export verified intact,
  retries pass — unresolved); Ctrl+C export NOT TESTED in automation; malware scanning absent
  (production blocker); cloud gate-split/region/deploy still owner-gated (5B.1F docs stand).
- **Next:** owner review/commit of v0.12.0 (tree uncommitted on `d09a7a4`). Phase 6 not
  started without approval.

## Phase 5B.1F status (2026-12-12) — complete (cloud readiness only; nothing deployed)

- **Preflight (read-only, verified):** CLI signed in as `gyanichachatech@gmail.com`; sole project
  `gyanichacha-913e9` (#976320644909); one WEB app "GyaniChacha Web"; Firestore `(default)`
  STANDARD/FIRESTORE_NATIVE in **asia-south1**, freeTier true; `functions:list` failed via CLI
  (treated as: no deployed functions verified — owner console check still required); Storage
  buckets not listable via Firebase CLI; billing plan not inspectable via CLI. v0.11.0 is
  **uncommitted** (HEAD `d09a7a4`); remote `origin` = github.com/Mayur-112005/gyanichacha exists.
- **Env hardening implemented:** staging locked to `gyanichacha-913e9`, production must not use
  the staging project, emulator mode rejected under staging, Functions runtime rejects emulator
  signals in staging/production; verify page hides emulator note outside emulator mode.
- **Key readiness finding:** the entire provisioning module (incl. `getMyAccount`,
  `requestAccountProvisioning`, consent callables) is emulator-gated via
  `assertSyntheticEmulatorOnly` — cloud staging needs a reviewed split (real provisioning allowed,
  synthetic verification fixture stays emulator-only) before any deploy. Auth credential ops also
  refuse outside emulator mode by design.
- **Verified so far:** lint ✓ typecheck ✓ unit **128/128** (new staging/prod locks + synthetic
  gate tests); emulator-guard suite 6/6 against the persistent suite; production build ✓.
  Remaining at checkpoint time was only this documentation set — now complete
  (`docs/PHASE_05B1F_REPORT.md` + 7 cloud guides). Full 94-test suite not re-run (no logic
  changes beyond the env guard; 5B.1E's consecutive 94/94 stands).

## Phase 5B.1C status (2026-12-12) — complete (see `docs/PHASE_05B1C_REPORT.md`)

- **Resolver:** `src/lib/auth/resolve-home.ts` (`resolveHome`, `sanitizeReturnPath`,
  `adminLandingPath`, `canAccessAdminPath`) + `src/services/accounts/home-service.ts`. Login/Google
  registration route through it; intended destinations honoured only when authorized (admin
  login no longer dumps students into the denied panel; editors land on `/admin/boards`).
- **Account page:** role-aware (staff → admin workspace + actual role; blocked → suspended panel;
  backend-unavailable → retry, not type selection; auth-error → recoverable panel, no login loop).
- **Admin:** nav filtered by server permissions (editor/reviewer never see Overview/Users/Audit);
  unauthenticated → `/admin/login`; denied vs unavailable distinguished with Retry/Sign out.
- **Guards:** staff detected in onboarding wizard + profile (admin-workspace messaging, no consent
  copy); dashboard `forbidden`/`consent-required`/`blocked-account` split; blank `learnerId`
  normalized.
- **Verified:** lint ✓ typecheck ✓ unit **111/111** (18 new resolver/nav tests). Browser journeys
  re-verified in 5B.1E. **Next: Phase 5B.1D (F-01, F-08, F-09, F-11, F-12, F-14, F-15).**

## Phase 5B.1D status (2026-12-12) — complete (see `docs/PHASE_05B1D_REPORT.md`)

- **F-01 fixed:** `useAdminLoader` rewritten (loader ref + latest-request guard); no render-driven
  refetch loop. Guard regression tests in `tests/config/admin-loader.test.ts`.
- **F-08/F-11 fixed:** parent dashboard shows retryable error state (never endless skeleton);
  verify page shows a recoverable error panel instead of indefinite "redirecting".
- **F-15 fixed:** retry actions on admin overview/users/audit and all five curriculum managers.
- **F-09 fixed:** obsolete EN/HI copy corrected/removed both locales (parent accounts, guardian
  onboarding, dashboard availability); parity tests pass.
- **F-12:** mobile nav focus trap + scroll lock; admin drawer Escape/focus-return; collapsed
  sidebar `aria-label`s.
- **F-14/F-13:** version aligned to **0.11.0** everywhere; ADR-034 records callable-only privilege
  model (rules unchanged).
- **Verified:** lint ✓ typecheck ✓ unit **114/114**. **Next: Phase 5B.1E (test hardening + full
  integration/browser verification).**

## Phase 5B.1E status (2026-12-12) — complete (see `docs/PHASE_05B1E_REPORT.md`, `docs/STABILIZATION_SPRINT_REPORT.md`)

- **Timeout root cause (measured):** first-hit callable cold starts 8–17s + intermittent
  `Failed to load function`; not assertion failures. Hardening: global setup warms all 44
  callables, shared bounded-retry transport helper, measured per-test timeouts only.
- **Results:** Firebase suite **94/94 twice consecutively** (351s, 490s) · unit **114/114** ·
  lint/typecheck/build ✓ · browser drives auth 15/15, onboarding 4/4, dashboard 14/14,
  parent 9/9, admin 8/8, curriculum 7/7, overflow 84/84.
- **Login latency fix:** post-login resolver bounded to 4s with `/account` hub fallback
  (cold-start callables measured 8–17s); drives hardened to state-based waits.
- **Persistence:** pre-test backup taken; isolated runs touched nothing persistent; restart
  re-verified (same UID/claim/record, client sign-in OK). Interactive Ctrl+C export remains
  NOT TESTED in automation — `firebase:backup` is the fallback.
- **Security:** zero diff to rules/`functions/src`; no secrets in diff; no cloud mutation.
- **Sprint closed at v0.11.0.** Next step needs owner approval (suggested 5B.1F scope in the
  sprint report §17). Do not start 5B.1F/5C, deploy, bill, commit or push without approval.

Phase 5B.1B (2026-12-12) fixed audit findings **F-02, F-06 and F-07** only: persistent emulator
storage outside Git, validated snapshots/quarantine, build-before-start, `admin:doctor`, hardened
bootstrap diagnostics, explicit `--yes` reset and an isolated-test port guard. Verified by a full
emulator restart drill (identity/role/claim/record preserved). See
`docs/PHASE_05B1B_REPORT.md`. No roadmap advancement, commit or push.

## Phase 5B.1B status (2026-12-12) — complete (stabilization only)

- **Persistence:** `npm run firebase:emulators` now runs `scripts/emulator-data.mjs` against
  `D:\GyaniChacha\emulator-data` (`current/`, `snapshots/`, `quarantine/`; override
  `GYANICHACHA_EMULATOR_DATA_DIR`). It builds Functions, validates/imports the last export, exports
  on graceful exit and restores the newest valid snapshot when `current/` is corrupt. The project is
  locked to `demo-gyanichacha`; data inside the Git tree is refused.
- **Commands:** `firebase:backup`, `firebase:restore`, `firebase:doctor`, `firebase:emulators:fresh`,
  `admin:doctor -- --email <email>`, and `firebase:reset -- --yes`. Automatic snapshots rotate to
  five; manual/protected/quarantined snapshots are never deleted.
- **Admin recovery:** bootstrap preflights Auth/Firestore/Functions and separates unreachable
  emulators from a missing identity; it refuses learner/parent conversion and non-active accounts,
  and verifies the claim write. `admin:doctor` is read-only and explains role/claim/doc mismatches.
- **Verified:** restart drill preserved UID `svTHkuyE9mSLwy3J9eFrwUJ6QrYi`, `super-admin` role/claim,
  `users` doc and `boards/drill_board_5b1b`; corrupt metadata was quarantined and recovered;
  live-project and repo-internal paths were refused; lint ✓ typecheck ✓ unit 93/93 ✓ build ✓;
  emulator suite latest full run 92/94 (2 timeouts, targeted reruns curriculum 10/10, onboarding 7/8 —
  see KNOWN_ISSUES #38); client sign-in after restart verified (UID + `super-admin` claim).
- **Open:** Automated Windows console `Ctrl+C` delivery is unreliable; take `firebase:backup`
  snapshots at milestones.

Phase 5B.1A (2026-12-12) was a **read-only system audit and stabilization planning pass**.
No implementation, migration, deployment, billing, commit or push was performed. New
documents: `docs/SYSTEM_AUDIT.md`, `docs/ROUTE_INVENTORY.md`, `docs/INTERACTION_AUDIT.md`,
`docs/FIREBASE_ARCHITECTURE_REVIEW.md`, `docs/STABILIZATION_PLAN.md`.

## Phase 5B.1A audit status (2026-12-12) — complete (read-only)

- **State:** working tree clean at start/end (docs only), branch `main`, latest commit
  `ea5f5fb`; emulators were not running and `D:\GyaniChacha\emulator-data` did not exist.
- **Verified this pass:** `npm run lint` ✓, `npm run typecheck` ✓, `npm run test` ✓ (93
  tests). `test:firebase` (last recorded 94/94) and `npm run build` were **not** re-run
  because no emulator session was active and heavy runs were out of scope.
- **Super Admin root cause (primary):** emulator state loss — no import/export persistence,
  reset deletes `@example.test` users and seeded collections, and the bootstrap CLI cannot
  recreate a deleted Auth identity. Secondary causes: seeded `admin@example.test` is role
  `admin` (not super-admin; no `content.write`), stale browser sessions after restart, a
  misleading "No emulator user" message when emulators are down, and Functions not built
  on a fresh clone.
- **High findings:** admin overview refetch loop (`useAdminLoader`); role-blind post-login
  routing with no admin entry point; admin/dashboard/onboarding consent loops for staff;
  editor/reviewer landing on unauthorized admin pages.
- **Recommended architecture:** persist emulator data now (Option A); keep real
  Auth/Firestore + local Next backend (Option B) as a read-only spike only; plan deployed
  Functions on Blaze (Option C) for the first approved remote/multi-device milestone; reject
  an external backend (Option D). Flutter should target the Firebase-native Option C shape.
- **Next:** owner approval for the stabilization P0 tasks in `docs/STABILIZATION_PLAN.md`.
  Do not start Phase 5C, deploy, enable billing, or commit/push without explicit approval.

## Phase 5B status (2026-12-11) — complete

- Callables: list/get/create/update/archive/restore for boards, gradeConfigs, streams,
  subjects, curricula — `content.write` (super-admin/editor), `content.read` for reads;
  transactional slug uniqueness, reference + archive-dependency guards, audit entries.
- UI: `/admin/boards|classes|streams|subjects|curriculum` live with search/filter/forms/
  archive-confirmation; chapters→settings remain coming-soon. New records private drafts.
- Verified: lint/typecheck ✓ · unit 93/93 ✓ · emulator tests 94/94 ✓ · build ✓ · browser
  curriculum drive 7/7 · screenshots `docs/screenshots/phase5b/`. Uncommitted (owner git).
- Pending owner decisions: 5C scope (chapters/topics), commit/push, cloud approvals.

## Phase 5A status (2026-12-11) — complete

- Permission model: super-admin/admin/editor/reviewer extending existing roles; server
  callables (context/overview/users/audit) recheck verified+active+stored-role permission.
- Bootstrap: `npm run admin:bootstrap -- --email <synthetic> --role <role>` — demo-only
  guard, verified identity required, idempotent, audited; live refusal verified (exit 1).
- UI: `/[locale]/admin` shell (sidebar/topbar/logout/lang), Overview/Users/Audit pages,
  `/admin/login`; other modules labelled coming-soon. No public admin registration.
- Verified: lint/typecheck ✓ · unit 93/93 ✓ · emulator tests 84/84 ✓ · build ✓ · browser
  admin drive 8/8 · screenshots `docs/screenshots/phase5a/`. Uncommitted (owner handles git).
- Pending owner decisions: 5B curriculum scope, cloud deployment approvals, ADC/App Check.

## Phase 4B.6 status (2026-12-11) — complete

- Security audit (`docs/SECURITY_AUDIT.md`): no critical/high defects; fixed security
  headers/CSP and client self-create rules (regression-tested). Cloud readiness plan in
  `docs/CLOUD_DEPLOYMENT_PLAN.md` (preserve current architecture). Production remains
  blocked on deployment approvals, real guardian verification, App Check, ADC, revocation.
- v0.8.0 pushed to private GitHub by owner (commit 8b3a7bc); tree clean at 5A start.

## Phase 4B.5 status (2026-12-11) — complete

- `getPersonalizedDashboard` callable: discriminated server authorization (unverified /
  not-provisioned / forbidden / consent-required / onboarding-incomplete / ok), rechecked
  per load incl. focus; returns only render fields + stored economy (zeroed) + availability.
- Routes: `/[locale]/dashboard` (adult own / guardian `?learnerId=`), `/[locale]/profile`
  (settings + major-change confirmation; theme follows saved grade), `/parent` extended
  with per-learner dashboard links. Learner switching clears state; withdrawal blocks on
  refetch (detection-on-refetch limits documented, KNOWN_ISSUES #33).
- Verified: lint/typecheck ✓ · unit 89/89 ✓ · emulator tests 74/74 ✓ · build ✓ · browser
  dashboard drive 14/14 (grades 2/5/8/11 themes, grade-change re-theme, guardian +
  withdrawal, overflow 0) · screenshots `docs/screenshots/phase4b5/`.
- Note: workstation disk hit ~0.3 GB free mid-validation (ENOSPC/cache cleared, builds
  re-passed after cleanup; KNOWN_ISSUES #34). Disk now ~10 GB free after restart cleanup.
- Pending owner decisions: 4B.6 scope, cloud deployment approvals, revocation design.

## Phase 4B.4 status (2026-12-11) — complete

- Callables: getOnboardingState / saveOnboardingProgress (resumable) / completeOnboarding
  (idempotent) / updateAcademicPreferences — per-call auth + consent rechecks, strict
  validation (boards/grades/streams/languages/preferences), server timestamps/years.
- UI: `/[locale]/onboarding` wizard (pathway→board/class→stream→languages→preferences→
  review), guardian learner selection, completion summary + theme preview. Competitive
  programs coming-soon only; content honesty = CBSE 6–8 MVP badge logic in config.
- Verified: lint/typecheck ✓ · unit 88/88 ✓ · emulator tests 68/68 ✓ · build ✓ · browser
  onboarding drive 4/4 (adult 11+Science→Future Achievers; guardian Class 2→Little
  Explorers; overflow 0 @320 EN/HI) · screenshots `docs/screenshots/phase4b4/`.
- React Bits/Motion deferred to later UI-refinement phase (recorded in docs).
- Pending owner decisions: 4B.5 scope, cloud deployment approvals, real verification.

## Phase 4B.3 status (2026-12-11) — complete

- Callables (Admin SDK, backend emulator-guarded): idempotent provisioning, guarded learner
  creation (deterministic IDs), synthetic verify fixture, grant/decline/withdraw consent,
  server-computed guardian dashboard. Consent machine + audit history; pending/declined/
  withdrawn/expired never grant access (callables + strengthened rules, local only).
- UI EN+HI: eligibility (adult learner / parent / minor→guardian), `/account` provisioning
  panel, `/parent` dashboard foundation with synthetic labelling.
- Verified: lint/typecheck ✓ · unit 83/83 ✓ · emulator tests 60/60 ✓ · build ✓ · browser
  parent drive 9/9 · screenshots `docs/screenshots/phase4b3/`. Dev server in emulator mode.
- Pending owner decisions: real guardian-verification method (legal review), production
  deployment of functions/rules, ADC, App Check, session-revocation/deletion design.

## Phase 4B.2 status (2026-12-11) — complete

- Service: register/login/Google/verify (60s resend cooldown)/reset/logout, safe error mapping,
  remember-me persistence, cloud-mode refusal. Context: `AuthProvider`/`useAuth`
  (initializing/unauthenticated/authenticated/verification-required/error).
- Routes EN+HI: `/login`, `/register`, `/forgot-password`, `/verify-email`, `/account`
  (temporary, guard-redirecting). Header/mobile sign-in placeholders are live links now.
- Eligibility: adult synthetic-test-account declaration gates registration + Google; minors see
  guardian-coming-soon (no child data, no fake consent, no age inferred; not proof of age).
- Verified: lint/typecheck ✓ · unit 76/76 ✓ · emulator tests 44/44 ✓ (incl. 7 auth integration)
  · production build ✓ · browser drive 15/15 (incl. Google popup + emulator verification link)
  · cloud refusal verified (no account created) · auth overflow 21/21 · screenshots in
  `docs/screenshots/phase4b2/`. Dev server restored to emulator mode on 3001.
- Pending owner/Console actions: enable cloud auth providers (when approving cloud testing),
  rules deployment approval, App Check, Admin ADC. Phase 4B.3 (guardian consent) not started.

## Phase 4B.1 status (2026-12-11) — complete

- Cloud web config retrieved read-only; default Firestore database exists. Nothing created,
  billed or deployed. Live values only in git-ignored `.env.cloud.local`.
- Modes: `npm run dev:local` (emulator, default) / `npm run dev:cloud` (explicit, project-locked
  `gyanichacha-913e9`, Auth+Firestore only) on port 3001 — never simultaneously (launcher clears
  `.next/dev`; Next itself refuses a second dev server).
- Verified: cloud probe Auth/Firestore init ok, read permission-denied (expected pre-rules);
  emulator probe succeeded; prod diagnostics 404. Lint/typecheck ✓, unit 71/71 ✓, emulator
  tests 37/37 ✓, production build ✓. Screenshots: `docs/screenshots/phase4b1/`.
- Owner actions pending: approve rules/index deployment, Admin ADC approach, auth providers,
  App Check, Storage/Functions (Blaze) decisions. Competitive-exam expansion is documented
  future scope only (schema §8), not implemented.

## Phase 3.1 status (2026-12-11) — complete

- Overflow root causes fixed (nowrap star row 622px, sidebar nav ~518px min-content, header
  lockup at 320px, EN header actions at 1024px) via wrapping + `min-w-0`/`minmax(0, …)` tracks +
  compact logo + `xl` header breakpoint. No page-level `overflow-x: hidden` added.
- `npm run test:overflow`: **84/84 checks pass** (12 routes × 320/360/390/430/768/1024/1440, EN+HI)
  on the production build. `npm run screenshots`: 13 PNGs in `docs/screenshots/phase3-refined/`.
- Chart bars fixed (definite-height flex track); Class 10 “Science stream” label removed; demo vs
  first-release subjects badged; Classes 1–3 illustrated cards + star week strip; Classes 4–6
  adventure map + text-list equivalent; Classes 7–9 podium + challenge dots; Classes 10–12 study
  calendar (no invented exam dates) + weak-topic bars; full-body mascot via the same generator;
  landing hero enriched and repeated preview badges reduced.
- Validation 2026-12-11: lint ✓, typecheck ✓, unit tests 65/65 ✓, Firebase emulator tests 36/36 ✓
  (untouched code, running emulators), production build ✓, overflow 84/84 ✓.
- `playwright-core` is a devDependency (no browser download; system Chrome via
  `PLAYWRIGHT_CHROMIUM_PATH` fallback, default standard Windows Chrome path).

## Completed tasks

- Design tokens rewritten with semantic colors, typography, radii, shadows, motion, and four theme override classes (`src/styles/tokens.css`, `src/app/globals.css`).
- Self-hosted fonts via `@fontsource-variable/*` (Plus Jakarta Sans, Inter, Noto Sans Devanagari).
- Brand assets generated by `scripts/generate-brand-assets.mjs` into `public/assets/brand/` (icon, logo, wordmark, OG cover, 5 mascot expressions) plus `src/app/icon.svg`.
- React brand components: `src/components/brand/{logo,mascot}.tsx`; original SVG icon set `src/components/ui/icons.tsx`.
- Shared UI primitives: badge, button, card, section-heading, progress, stat-card, status-badge, tooltip, modal, empty/loading/error states, achievement-badge, xp-display, learning-activity-chart, learning-path, subject-card.
- i18n: `next-intl` 4.17.2, `src/i18n/{routing,request,navigation,content}.ts`, `src/proxy.ts` (Next 16 middleware rename), `messages/en.json` + `messages/hi.json` (full parity).
- Routes restructured to `src/app/[locale]/` with `(public)` and `(dashboard)` groups; public header/footer/mobile-nav/language-switcher; localized error/not-found.
- Landing page sections A–L implemented (`src/components/landing/*`), FAQ JSON-LD mirroring visible text.
- Theme engine extended with `ThemePresentation` (`src/themes/types.ts`, `learning-themes.ts`); grade mapping unchanged.
- Preview data layer `src/data/preview/dashboard-data.ts` (synthetic only; leaderboard rank derived by `getChampionLeaderboard()`).
- Four distinct dashboards in `src/components/preview/dashboards/` behind `PreviewShell` + toolbar/footer; routes `/[locale]/preview` and `/[locale]/preview/class/[grade]` (grades 1–12 statically generated, invalid grades 404).
- SEO: `src/app/robots.ts`, `src/app/sitemap.ts`, localized metadata, preview `noindex`, OG/Twitter cards. `/dev/firebase` preserved under `[locale]`, 404 in production.
- Tests: 65 unit tests passing (`tests/themes/`, `tests/i18n/`, `tests/preview/`, `tests/config/`).
- Previous session verified: lint pass, typecheck pass, production build pass (41 static pages), runtime route checks pass, screenshots captured in `docs/screenshots/phase3/` (9 images: landing EN desktop/mobile, landing HI desktop, preview index, classes 1/6/7/10 desktop, class 6 mobile).
- Firebase Phase 2 code, rules, functions, emulator/seed scripts untouched by Phase 3 preview work (previews never call Firebase).

## Incomplete tasks

1. ~~Re-run full validation after takeover~~ — done 2026-12-10: lint, typecheck, 65 unit tests,
   `functions:build`, production build, format-then-relint/re-test, runtime smoke, and all 36
   emulator tests against the running Emulator Suite all passed (see `docs/PHASE_03_REPORT.md` §10).
2. ~~Write docs~~ — done: `BRAND_GUIDELINES.md`, `DESIGN_SYSTEM.md`, `THEME_ARCHITECTURE.md`,
   `PHASE_03_REPORT.md`; updated `PROGRESS`, `ROADMAP`, `UI_UX_GUIDELINES`, `ARCHITECTURE`,
   `DECISIONS` (ADR-028–031), `CHANGELOG` (0.3.0), `KNOWN_ISSUES` (#22–23), `README`.
3. Deliver the 17-section Phase 3 report to the owner and stop before Phase 4.
4. Phase 3.1 refinement (above) — validated 2026-12-11.
5. Phase 4B.1 cloud integration preparation — validated 2026-12-11 (see report).
6. Phase 4B.2 authentication — validated 2026-12-11 (see report). Owner decisions on cloud
   provider enablement / rules deployment / App Check are the next gate. **← current step**

## Recently modified files (Phase 3, previous session)

- `src/styles/tokens.css`, `src/app/globals.css`
- `src/i18n/*`, `src/proxy.ts`, `messages/en.json`, `messages/hi.json`
- `src/themes/types.ts`, `src/themes/learning-themes.ts`
- `src/config/{app,features,navigation}.ts`
- `src/components/{brand,ui,layout,landing,preview}/**`
- `src/app/[locale]/**`, `src/app/{robots,sitemap}.ts`, `src/app/icon.svg`
- `src/data/preview/dashboard-data.ts`, `scripts/generate-brand-assets.mjs`, `public/assets/brand/*`
- `tests/{i18n,preview,config,themes/presentation.test.ts}`

## Known errors / watch items

- No known code errors at handover. Previous fixes: removed `dynamicParams` (incompatible with `cacheComponents`), removed manual cookie write in language switcher (ESLint immutability), corrected `GRADE_IDS` import source.
- `next-intl` + `cacheComponents` static rendering works via `next/root-params`; keep an eye out in build logs.
- `firebase-tools` v16 will require Java 25 later; Java 22 works now.
- Legal/privacy review remains a launch blocker for real student data (documentation-level, not code).
- `npm audit` previously reported dev-tree vulnerabilities (13 moderate, 1 high) after adding font packages; production audit was clean previously — recheck during validation.
- Dev server runs on `http://localhost:3001/`; Firebase Emulator UI on `http://localhost:4000/`. All changes are uncommitted; no remote/push. Do not commit unless asked.

## Next implementation step

Owner decisions: (a) review/commit the completed sprint (5B.1C-E, v0.11.0; owner handles git —
suggested message in `docs/STABILIZATION_SPRINT_REPORT.md` §16); (b) approve a proposed Phase
5B.1F scope (editor/reviewer browser drives, local Functions warm-up UX) before any new feature;
(c) Phase 5C scope (chapters/topics/resources); (d) cloud path per
`docs/CLOUD_DEPLOYMENT_PLAN.md`; (e) real guardian-verification + legal review before any
minor onboarding; (f) session-revocation/cache/deletion design. Do not start 5B.1F/5C without
approval.
Day-to-day: emulator is the default — `npm run firebase:emulators` (persistent, builds Functions),
then `npm run dev:local`; admin at `/en/admin` after `npm run admin:doctor` +
`npm run admin:bootstrap`. Take `npm run firebase:backup -- --label <milestone>` before risky work
and stop with `Ctrl+C`, waiting for the export. Re-checks: `npm run lint`, `npm run typecheck`,
`npm run test`, `npm run test:firebase` (stop the persistent suite first), `npm run build`,
`node scripts/curriculum-check.mjs http://localhost:3001`.

## Constraints reminder

- No auth UI/logic, payments, AI, deployment, Blaze billing, or Phase 4 work without approval.
- Previews are synthetic/read-only and must never read or write Firebase.
- Preserve Firebase rules/functions/emulator scripts and emulator tests; never weaken rules to
  make a cloud connection test pass. Seed/reset are emulator-only and refuse cloud-dev.
- Keep the frontend on port 3001; never run dev:local and dev:cloud simultaneously.
