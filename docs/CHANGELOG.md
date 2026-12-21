# Changelog

Phase 12 Android · Restored standard Android debug signing and generated the isolated USB demo APK. Release signing remains disabled.

Phase 12 · Added apps/mobile, Android and iOS runners, localized student screens, isolated sync verification, widget captures and mobile release documentation. Web application business code unchanged.

## Phase 11 · Production readiness

Updated Next and lint patch. Added body, throttle, indexing and startup guards, correlation logging, privacy request and export controls, bilingual policy, admin counts, learner accessibility fix, benchmark and offline release lane. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

Added performance, activity, rule-based next steps, goals, notification centre, bilingual report history, authorized PDF export and Super Admin reporting. Added synthetic recipient, mock mail and job checks. No hosted activation.

## Phase 9.1 · Curriculum tutor

2026-12-20 · Added the isolated educational simulation, live lesson and assessment gates, private bounded history, daily plan limits, bilingual student and Super Admin workspaces and [verification evidence](PHASE_09_1_TEST_MATRIX.md).

## 2026-12-20 · Phase 8.3 local changes

- Added Super Admin-managed direct publication grants, private draft successors, validation, conflict detection, revision history and restoration across the CMS and assessments.
- Repurposed Review & Publish as Content Moderation. Kept the route and optional review queue, made decisions visible after Start review and enabled direct recovery of legacy submissions.
- Added authenticated reports, reasoned moderation, administrative holds and actor-specific history. Preserved previous grading inputs and membership policies across updates.
- Moved assessment reporting out of the narrow question navigator and distinguished earlier releases from the current status in both languages.
- Updated English and Hindi editors, contributor and admin workflows, recovery records, regression coverage and [screenshots](PHASE_08_3_TEST_MATRIX.md). No live release or data migration.

## Phase 8.2 · Local payment infrastructure

Added an isolated billing provider, verified notifications, versioned pricing, coupons, transaction and refund records, student checkout simulation and a Super Admin billing tab. No gateway or real charges.

## Phase 8.1 · Membership and entitlements

Added bilingual membership and public premium pages, a Super Admin workspace, plan history, configurable multi-method locks, educational redemptions in the existing wallet and server enforcement on student delivery and attempts. No migration, provider or deployment.

## Phase 7.3 · local changes

Added a class configuration preview, paged academic catalogue, restore and withdrawal operations, revision-safe row actions, multi-question authoring, bilingual validation and audited Super Admin self-approval. [Verification and limitations](PHASE_07_3_REPORT.md).


## Phase 7.2 · 2026-12-18

Applied the owner-approved academic identity to shared shells and redesigned the English and Hindi public site with locally hosted typography, a photographic hero and a labelled dashboard demonstration. See the [verification report](PHASE_07_2_REPORT.md).

## Phase 7 · 2026-12-18

Fixed reward transaction ordering and protected existing debit records. Added competing purchase and balance checks. Corrected answer selection for full results and the pending objective score display. Added an optional Firebase test warm-up switch.

All notable changes to this project are documented here. The project is pre-release and not deployed.

## [Unreleased] — Phase 6.3B platform redesign (2026-12-18)

### Changed

- **Cohesive platform redesign (presentation only):** global palette aligned to brand tokens; `.platform-shell` compact scope across public/auth/student/contributor/preview; compact auth layout (no split-screen panel); student sidebar app shell with account menu + mobile drawer; Contributor Studio moved to its own `(contributor)` shell group (URLs unchanged); slimmer public header and hero; dashboard grid density by theme; learning-workspace breadcrumb. Dark mode deferred; zero new dependencies.
- Verified: lint/typecheck ✓ · unit 187/187 ✓ · `build:hosted` 183 pages ✓ · screenshots `docs/screenshots/phase6-3b/`. See `docs/PHASE_06_3B_REPORT.md`.

## [Unreleased] — Phase 6.1 B1 closure (2026-12-16)

### Verified / Changed

- **Blocker B1 closed:** hosted deny-all Firestore rules (owner-verified in
  Console) proven compatible — 35/35 backend suites pass under deny-all in an
  isolated emulator; new permanent client-denial rules suite (4/4).
- Added `firestore.hosted.rules` as the only hosted-deployable ruleset;
  warning header on local `firestore.rules`; removed two dead direct-client
  Firestore foundation services (imported by nothing).
- No rules deployed, no cloud writes, no commits.

## [Unreleased] — Phase 6.1 (2026-12-15)

### Added / Changed / Fixed

- **Hosted Spark runtime:** fail-closed `scripts/hosted-server.mjs`
  (`npm run start:hosted`, `npm run build:hosted`), `GET /api/health`,
  `render.yaml`, `.env.hosted.example`. Local `dev:cloud` loopback behaviour
  unchanged. Staging-pinned to `gyanichacha-913e9`; Storage route-denied.
- **CMS regression resolved:** ContributorGuard + review-queue automatic
  retries for cold-load failures; warmed drive now passes 13/13.
- **Production CSP:** YouTube nocookie/youtube frame embeds allowed
  (previously blocked in production).
- **Backend route:** rate-limit client key uses last X-Forwarded-For entry.
- Release docs: `MVP_RELEASE_TRACKER.md`, `MVP_SPARK_DEPLOYMENT_GUIDE.md`,
  `MVP_ENVIRONMENT_VARIABLES.md`, `MVP_TEST_REPORT.md`,
  `MVP_KNOWN_LIMITATIONS.md`, `MVP_ROLLBACK_GUIDE.md`, `MVP_DEMO_CONTENT.md`.
  No Blaze/deploys/commits/DNS/IAM changes. Owner approval checkpoint.

## [Unreleased] — Phase 6 (2026-12-15)

### Added / Changed / Fixed

- **Student learning backend:** 14 authorized callables (subjects, chapters,
  topics, resources, dashboard summary, progress, bookmarks, continue
  learning, activity, study sessions; allowlist 95). Published-only delivery
  from published revisions with full academic-chain revalidation; questions
  withheld until Phase 7; no answer keys served.
- **Functional student UI:** real-data dashboard for all four themes (no
  fictional XP/coins/mastery), My Subjects library, chapter/topic
  navigation, integrated lesson workspace (safe blocks, YouTube-nocookie
  embeds, emulator signed files / honest Spark storage states), bookmarks,
  learning activity, measured-only study time.
- **CMS:** published revisions can be superseded by a new draft revision
  (published copy stays live until the new revision publishes).
- Tests: unit 183/183 · learning integration 5/5 · drives 15/15 + 15/15 +
  7/7 + 10/10 · build ✓. No cloud writes/deploys/commits.
  See `docs/PHASE_06_REPORT.md`.

## [Unreleased] — Phase 5J.5 (2026-12-15)

### Added / Changed / Fixed

- **Simplified registration:** name/email/password + one adult-confirmation
  checkbox. Removed eligibility cards, confirm-password, register remember-me;
  login no longer gates Google behind eligibility.
- **Verification failures surfaced:** register no longer swallows
  `sendEmailVerification` errors (`verificationSent` + resend path).
- **Automatic adult provisioning:** server requires `adultConfirmed` for new
  accounts, records eligibility, converges claims to the stored role, never
  converts/escalates. Contributor-purpose signups excluded. Cloud non-members
  see "Your account is verified. Access is awaiting approval."
- **2-step catalogue onboarding:** new bounded `getOnboardingCatalogue`
  (allowlist 81); board/class + stream only when configured, then languages;
  no defaults/program step; backend association validation; completion goes
  to `/dashboard`, not previews. Profile options catalogue-derived.
- **Parent signup UI deferred** (machinery, consent records, fixture retained;
  existing parent accounts unaffected).
- Tests: unit 180/180 · Firebase targeted 26/26 · drives 7/7 + 15/15 + 10/10 · build ✓.
  No cloud writes/deploys/commits. See `docs/PHASE_05J5_REPORT.md`.

## [Unreleased] — Phase 5J.4 (2026-12-15)

### Added / Changed

- **Unified admin UX:** WORKSPACE/MANAGEMENT/TOOLS navigation; Content Studio
  (videos/lessons/notes/resources/questions, shared filters/pagination, editor
  hydration/blocks/preview/unsaved protection); Question Bank tabs with
  duplicate/add-to-set/ordered sets; unified Review & Publish with preflight;
  structured contributor scope picker; Users & Access cloud-tester management
  (audited callables, allowlist 80); actionable overview with coverage counts;
  Import & Export workspace. Legacy routes preserved as presets.
- Tests: unit 177/177 · Firebase targeted 35/35 · build ✓ · split-run browser
  evidence (explorer 21/21, j4 targeted 12/12). No cloud writes/deploys.
  See `docs/PHASE_05J4_REPORT.md`.

## [Unreleased] — Phase 5J.3 (2026-12-14)

### Added / Changed / Fixed

- **Missing-records root cause fixed:** list handlers that used `where + orderBy` on
  different fields (requires composite indexes absent on live Spark) now use
  equality-only queries with bounded in-memory sort + cursor pagination. Explorer shows
  per-branch errors with Retry instead of silent empty branches.
- **Explorer redesigned** from two panels to a full-width accordion: folder rows with
  contextual Add buttons and overflow menus, inline essential-only forms (Advanced
  collapsed), no stream controls in class creation, explicit Add-stream only for
  Classes 11–12, manual subject creation with catalogue reuse offer. Creation reveals,
  highlights and scrolls to new rows; expansion persists.
- **New transactional callables:** `addSubjectToCurriculum`, `associateStreamToClass`
  (server-side slug/dedupe, audited; Spark allowlist 75→77). Nullable-cursor hardening
  for callable transport serialization.
- Tests: unit 177/177 · targeted Firebase 25/25 · browser drive 21/21 · build ✓.
  Read-only cloud probes only; no cloud writes/deploys/commits. See `docs/PHASE_05J3_REPORT.md`.

## [Unreleased] — Phase 5J.2 (2026-12-13)

### Added / Changed

- **Simplified Academic Management:** admin sidebar academic group collapses from seven
  entries to **Educational boards** + **Curriculum Explorer**. Legacy academic routes remain
  functional. Boards rows deep-link into the explorer (`?board=`); editor/reviewer landing
  now the explorer.
- **Curriculum Explorer** (`/[locale]/admin/curriculum-explorer`): two-panel hierarchical
  workspace (Board → Class → Stream where configured → Subject → Chapter → Topic) with lazy
  cached loading, breadcrumbs, URL-persisted selection, keyboard tree navigation, contextual
  inline create/edit/reorder/archive, subject chapter index, paste-bulk chapters/topics and
  structured CSV import (template → preview → dry-run → confirm; drafts only; XLSX
  unsupported). EN+HI. All operations reuse existing trusted callables; no new callables.
- **Backward-compatible chapter `subjectId`:** optional, server-validated against the
  curriculum's subjects, on `createChapter`/`updateChapter` and the chapter import row;
  legacy unassigned chapters surface with an assign action.
- **Environment indicators fixed:** admin badge + overview notice now derive from verified
  runtime mode/transport (`Dev · Emulator` / `Cloud Dev · Firebase Spark` /
  `Cloud · Firebase Functions`); `dev:cloud` binds exclusively to `127.0.0.1`.
- Tests: unit 176/176 · targeted Firebase 20/20 · browser drive 19/19 · build ✓. No cloud
  mutations, Blaze, deploys or commits. See `docs/PHASE_05J2_REPORT.md`; ADR-039.

## [Unreleased] — Phase 5J.1 (2026-12-13)

### Added / Changed

- **Trusted Next.js Spark backend:** `/api/backend/<callable>` invokes canonical handlers via
  `.run()` behind an explicit allowlist (75 allowed / 2 storage-gated / 6 hard-denied); typed
  3-mode transport for all services; route-level staging/suspension pre-checks; `checkRevoked`
  token verification. Dashboards/admin/storage-independent CMS are Spark-ready for staging members.
- **Windows fix:** `dev:cloud` Functions build via `cmd.exe /d /s /c` (fixes `spawnSync npm.cmd
  EINVAL`), with exposed subprocess errors.
- Tests: unit 165/165 · full Firebase 104/104 · CMS browser drive 13/13 (warmed; cold-load flake
  documented). Docs: `PHASE_05J1_REPORT.md` (+ Owner Cloud Activation Commands), architecture/
  transport/credential guides, ADR-038. No Blaze/deploys/remote writes.

## [Unreleased] — Phase 5J (2026-12-13)

### Added / Changed

- **Real Firebase Spark integration (code) + Blaze preparation:** cloud Auth enabled for approved
  adult testers; typed capability matrix; Spark resolver states + restricted cloud account hub;
  backend gate split (default-deny `stagingTesters/{uid}`, synthetic fixture remains
  emulator-only); Functions prepared for asia-south1 (scale-to-zero, bounded resources);
  dry-run-default cloud reference-data initializer (18 curated records) and cloud admin bootstrap;
  read-only `cloud:verify` probe; generated functions inventory (83 callables). No Blaze, billing,
  deployment, bucket, rules deploy, remote writes, accounts or emails in this phase.
- Docs: `PHASE_05J_TRACKER.md`, `FIREBASE_SPARK_INTEGRATION.md`, `FIREBASE_CAPABILITY_MATRIX.md`,
  `SPARK_TO_BLAZE_UPGRADE.md` (+ report on completion); ADR-036/037.

## [0.12.0] — 2026-12-12

### Added

- **Phase 5 complete CMS (5C–5I), website-only content management (emulator-only):**
  chapters/topics CRUD with cascading selectors; contributor applications with super-admin
  approval + curriculum scopes + suspension; unified versioned content revisions for videos
  (direct MP4/WebM upload with magic-byte verification + validated YouTube links), PDF notes,
  structured lessons, resources, questions (7 types, answer keys in separate protected
  collection) and question sets; review workflow (assignment, no self-review, comments);
  super-admin publishing with public-safe projection; bulk CSV/JSON import (dry-run,
  idempotent, injection-safe reports); in-app notifications; CMS overview counts.
  38 new callables (83 total). No cloud deployment/billing changes (5B.1F readiness stands).
- Tests: unit 142/142 · Firebase integration 104/104 (94 prior + 10 CMS) · CMS browser drive
  13/13 (register→apply→approve→studio→video/PDF→review→approve→publish, all via UI).

## [0.11.0] — 2026-12-12

### Added

- Combined stabilization sprint Phases 5B.1C + 5B.1D + 5B.1E (emulator-only; no deploy, no billing):
  - **5B.1C** — centralized typed account-destination resolver (`src/lib/auth/resolve-home.ts`,
    `home-service.ts`); login/registration routing by authoritative role/onboarding state;
    role-aware account page (staff/blocked/unavailable states); permission-filtered admin
    navigation with `/admin/login` routing and denied-state recovery; staff guard fixes in
    onboarding/profile/dashboard (F-03, F-04, F-05, F-10).
  - **5B.1D** — admin overview refetch loop fixed (stable loader, stale-response guard, F-01);
    parent dashboard error/retry states (F-08); verify-email error state (F-11); retry actions on
    admin overview/users/audit/curriculum managers (F-15); obsolete EN/HI copy corrected (F-09);
    mobile/admin navigation focus management (F-12); version metadata aligned (F-14).
  - **5B.1E** — test hardening and full integration/browser verification (see
    `docs/STABILIZATION_SPRINT_REPORT.md` for exact results).
- Version metadata aligned: root and Functions `package.json` now `0.11.0` (were stale `0.1.0`).

## [0.10.0] — 2026-12-11

### Added

- Phase 5B curriculum structure management (emulator-only): server callables for boards,
  grade configurations, streams, subjects and curriculum relationships (create/update/
  archive/restore, no deletes) under the 5A permission matrix (writes: super-admin/editor),
  transactional slug-ID uniqueness, reference/archive guards and audit logging; bilingual
  admin pages at `/[locale]/admin/boards|classes|streams|subjects|curriculum`.
  New `gradeConfigs`/`streams` collections on existing schema; composite indexes prepared
  locally (not deployed). No chapters/topics/content yet.
- Tests: 10 curriculum integration tests; browser drive 7/7; screenshots in
  `docs/screenshots/phase5b/`. Docs: `CURRICULUM_ARCHITECTURE.md`, `PHASE_05B_REPORT.md`.

## [0.9.0] — 2026-12-11

### Added

- Phase 5A secure admin foundation (emulator-only): permission model
  (super-admin/admin/editor/reviewer extending existing roles), guarded bootstrap CLI
  (`npm run admin:bootstrap`, demo-only, idempotent, audited), read-only admin callables
  (context, overview aggregates, paginated user directory without emails/tokens, audit
  log), and a bilingual `/[locale]/admin` shell (Overview/Users/Audit Logs implemented;
  curriculum modules labelled coming-soon). No public admin registration; no curriculum CRUD.
- Tests: 4 permission unit tests, 9 admin integration tests, browser drive 8/8;
  screenshots in `docs/screenshots/phase5a/`. Docs: `ADMIN_ARCHITECTURE.md`,
  `ADMIN_SETUP.md`, `PHASE_05A_REPORT.md`.

### Security

- Privileges granted only by trusted server operations; every callable rechecks verified
  email, active provisioned account and stored-role permission. No deployments/cloud use.

## [0.8.0] — 2026-12-11

### Security

- Phase 4B.6 audit: added env-aware security headers (CSP incl. Google sign-in allowances,
  nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy; HSTS in production);
  removed client self-create rules for `users`/`studentProfiles` (server provisioning only)
  with regression test. No deployments, no cloud changes, no dependency force-upgrades
  (production audits clean; dev-tree `firebase-tools` findings documented).
- Docs: `SECURITY_AUDIT.md`, `CLOUD_DEPLOYMENT_PLAN.md`, `PHASE_04B6_REPORT.md`; Git/GitHub
  setup recorded as a post-phase owner action (no init/commit/push performed).

## [0.7.0] — 2026-12-11

### Added

- Phase 4B.5 protected personalized dashboards (emulator-only): `getPersonalizedDashboard`
  callable with discriminated server authorization (verified/provisioned/onboarded/consent
  rechecked per load), `/[locale]/dashboard` + `/[locale]/profile` routes, guardian learner
  switching from `/parent`, theme resolution from saved grade, honest empty states (no fake
  metrics/lessons/scores). Profile settings reuse `updateAcademicPreferences` with
  major-change confirmation.
- Tests: 1 unit + 6 dashboard integration; browser drive 14/14; screenshots in
  `docs/screenshots/phase4b5/`. Docs: `DASHBOARD_ARCHITECTURE.md`, `PHASE_04B5_REPORT.md`.

### Security

- No client Firestore reads for dashboards; learner switching clears state and cancels
  in-flight loads; withdrawal blocks on refetch. Documented revocation/cache limits;
  no deployments or cloud use.

## [0.6.0] — 2026-12-11

### Added

- Phase 4B.4 academic onboarding & personalization (emulator-only): onboarding callables
  (get state / save progress / idempotent complete / update preferences) with per-call
  authorization and consent rechecks; `studentProfiles` onboarding fields; localized
  multi-step `/[locale]/onboarding` wizard with resumable server saves, guardian learner
  selection, curriculum-availability honesty (CBSE 6–8 MVP only), and grade→theme
  resolution summary. Competitive programs shown as coming-soon only.
- Tests: 5 config unit tests, 8 onboarding integration tests, browser drive 4/4;
  screenshots in `docs/screenshots/phase4b4/`. Docs: `ACADEMIC_ONBOARDING.md`,
  `PHASE_04B4_REPORT.md`. React Bits/Motion deferred to UI-refinement phase (recorded).

### Security

- Academic writes are server-only through validated callables; roles/XP/coins/scores/
  consent/entitlements/audit fields are not client-writable. No deployments or cloud use.

## [0.5.0] — 2026-12-11

### Added

- Phase 4B.3 account provisioning + guardian/consent foundations (emulator-only): server
  callables for idempotent provisioning (`users`), guardian-managed learner profiles
  (independent IDs), parent links, consent state machine
  (pending_verification → pending_consent → granted/declined/withdrawn/expired) with history
  and audit logs; emulator-only synthetic verification fixture (backend-guarded, no
  client-verified flag). UI: extended eligibility (adult learner / parent / minor→guardian),
  `/account` provisioning panel, `/parent` dashboard foundation (EN+HI).

### Changed

- Firestore rules: parent-link reads now also require granted, unexpired consent (local only,
  not deployed). Seed consent gained explicit `expiresAt: null`.

### Security

- Clients cannot write roles, links, consents, verification or profiles; all mutations are
  server callables re-checking verified email, provisioned role and link ownership.
  Synthetic verification refuses non-emulator runtimes and is not legal consent. No cloud
  accounts, deployments, Blaze or Analytics. Docs: `ACCOUNT_ARCHITECTURE.md`,
  `PARENTAL_CONSENT.md`, `PHASE_04B3_REPORT.md`.

## [0.4.0] — 2026-12-11

### Added

- Phase 4B.2 authentication (emulator-first, EN/HI): email/password registration and login,
  Google sign-in, email verification with 60s resend cooldown, generic password reset,
  logout, remember-me persistence, safe localized error mapping. Routes `/[locale]/login`,
  `/register`, `/forgot-password`, `/verify-email`, `/account`; `AuthProvider`/`useAuth`
  context; header/mobile-nav placeholders replaced with live links.
- Adult synthetic-test-account eligibility gate before registration/Google; guardian
  coming-soon panel for minors (no child data collected, no fake consent).
- Cloud account creation disabled in the app outside emulator mode (service-layer refusal).
- Tests: 5 auth unit tests, 7 Auth-Emulator integration tests, browser drives
  (`scripts/auth-check.mjs` 15/15, `scripts/cloud-auth-check.mjs`, auth overflow 21/21);
  screenshots in `docs/screenshots/phase4b2/`. Docs: `AUTHENTICATION.md`, `PHASE_04B2_REPORT.md`.

### Security

- No Firestore profiles/roles created; route guards are UX only. No deployments, no cloud
  accounts, no real emails sent in tests, no Analytics. Client gating limits documented.

## [0.3.2] — 2026-12-11

### Added

- Phase 4B.1 live Firebase integration preparation against the owner's Spark project
  `gyanichacha-913e9`: explicit cloud-dev mode (`NEXT_PUBLIC_FIREBASE_CLOUD_DEV=true`,
  project-locked, development-only) alongside the emulator default. Commands `npm run dev:local`
  and `npm run dev:cloud` (port 3001, mutually exclusive) via cross-platform
  `scripts/dev-mode.mjs`; git-ignored `.env.cloud.local` + committed `.env.cloud.example`.
- Mode resolution hardening in `src/lib/firebase/{emulators,config,client}.ts`: conflicting
  flags and foreign projects throw; Storage bucket not required in cloud-dev; Storage/Functions
  accessors report deferred-unavailable there; Analytics never initialized.
- Diagnostics page (`/[locale]/dev/firebase`, still 404 in production) now reports mode/project
  and runs a browser probe separating SDK init, network reachability and rules outcomes.
- Competitive-examination expansion documented as future scope only (programs/courses/batches,
  JEE/NEET/foundation, PYQs/DPPs/mocks, marking schemes, Mission Achievers theme) in
  `DATABASE_SCHEMA.md` §8 and `ROADMAP.md` — not implemented.

### Fixed

- Browser Firebase config could silently empty in cloud-dev: dynamic `process.env[key]` reads
  defeat Turbopack compile-time inlining. Config now uses static env accesses
  (`getFirebaseEnvRecord`).

### Security

- Nothing deployed to the live project (no rules/indexes/functions/hosting), no Blaze billing,
  no accounts created/imported, seed/reset explicitly refuse cloud-dev. Cloud read returns
  permission-denied until the owner approves a rules deployment — expected deny-by-default.

## [0.3.1] — 2026-12-11

### Fixed

- Mobile horizontal overflow on the homepage and dashboards. Measured root causes (not masked):
  a nowrap 15-star row forcing a 622px minimum width, sidebar/top preview navigation contributing
  ~518px of min-content, the header logo lockup overflowing at 320px, and English desktop header
  actions overflowing at 1024px. Fixed with wrapping flex rows, `min-w-0` grid/flex items,
  `minmax(0, …)` grid tracks, a compact small-screen logo and an `xl` desktop-header breakpoint.
  Verified with `scripts/overflow-check.mjs`: 84 route/width/locale combinations, zero overflow.
- Collapsed bar charts in Classes 1 and 10: bar heights used percentages against an auto-height
  parent. The chart now uses a definite-height flex track; bars render in Classes 10–12 and the
  youngest dashboard uses a pictorial week strip instead of numeric minute bars.

### Changed

- Mascot redrawn full-body (kurta, trousers, shoes; book/thumbs-up/celebration/thinking-chin
  poses) in `scripts/generate-brand-assets.mjs`; same five expressions and component API.
- Classes 1–3: illustrated colour subject cards with star progress (no percentages, no rankings),
  bigger buttons, rainbow hero scenery.
- Classes 4–6: basic chapter cards replaced by an illustrated adventure map (winding dotted
  trail, checkpoint buttons with spoken states, legend) plus an equivalent text-list journey.
- Classes 7–9: compact top-three leaderboard podium above the full table, visible XP-to-next-level
  text, subject support badges, weekly-challenge day dots.
- Classes 10–12: incorrect “Science stream” label removed (stream selection noted as Classes
  11–12 only, grade shown from the route), study-calendar preview with no invented exam dates,
  weak-topic confidence bars, focus tags on revision priorities.
- Demo vs first-release subjects are now badged per subject (`SubjectSupportBadge`); the first
  release is CBSE Class 6–8 Mathematics and Science.
- Landing page: richer hero illustration with full-body mascot, rainbow/book scenery and an
  English subject chip; repeated per-card “Preview only” badges removed (honest status notes and
  feature statuses retained); accent-topped “how it works” steps for section variety.

### Added

- `scripts/overflow-check.mjs` (`npm run test:overflow`) and `scripts/capture-screenshots.mjs`
  (`npm run screenshots`) using `playwright-core` with the system Chrome; 13 refined screenshots
  in `docs/screenshots/phase3-refined/`. ADR-032.

### Security

- No Firebase code, rules, functions or emulator scripts changed; emulator tests re-passed 36/36
  against the locally running Emulator Suite. No live Firebase, billing or deployment.

## [0.3.0] — 2026-12-10

### Added

- Provisional Phase 3 brand identity: semantic design tokens, four theme token overrides, self-hosted
  Plus Jakarta Sans/Inter/Noto Sans Devanagari, generated logo/mascot SVG assets
  (`scripts/generate-brand-assets.mjs`, `public/assets/brand/`) and React `Logo`/`Mascot` components.
- Reusable UI component set (original SVG icons, buttons, badges, cards, progress, charts with
  screen-reader tables, native-dialog modal, tooltip, XP/achievement displays, subject cards,
  empty/loading/error states).
- Internationalization with `next-intl` 4.17.2: English/Hindi dictionaries with enforced parity,
  locale-prefixed routes, language switcher, `src/proxy.ts`.
- Public landing page (sections A–L) with honest feature statuses, FAQ JSON-LD, localized metadata,
  `robots.txt` and `sitemap.xml`.
- Four distinct synthetic dashboard previews at `/preview` and `/preview/class/1..12`
  (invalid grades 404); previews never call Firebase.
- 30 new unit tests (theme presentation, i18n parity, preview data, feature-status honesty) —
  65 root tests total; screenshots in `docs/screenshots/phase3/`.
- Docs: `BRAND_GUIDELINES.md`, `DESIGN_SYSTEM.md`, `THEME_ARCHITECTURE.md`, `PHASE_03_REPORT.md`,
  `HANDOVER.md`; ADRs 028–031.

### Changed

- Routes restructured under `src/app/[locale]/` with `(public)` and `(dashboard)` groups;
  `/dev/firebase` diagnostics preserved under the locale prefix (404 in production).
- `LEARNING_THEMES` extended with typed `ThemePresentation`; grade mapping unchanged.

### Security

- No Firebase configuration, rules, functions or seed scripts were modified. Preview routes are
  `noindex` and exclude synthetic data from crawling; no secrets or student data are exposed.

## [0.2.0] — 2026-12-10

### Added

- Firebase client SDK foundation with lazy, browser-only initialization and emulator connections.
- Server-only Admin SDK foundation with Application Default Credentials and optional explicit
  credentials.
- Firebase Emulator Suite configuration for Auth, Firestore, Functions, Storage and the Emulator UI
  under the demo project `demo-gyanichacha`.
- Deny-by-default Firestore rules covering public curriculum, accounts, profiles, relationships,
  assessments, ledgers, rewards, subscriptions, entitlements, notifications, audit logs and settings.
- Deny-by-default Storage rules for public curriculum, drafts, premium media, student files and
  unapproved paths.
- Cloud Functions package with `healthCheck` and `getAuthenticatedContext`, plus runtime safety,
  error, logging, validation and authentication utilities.
- Deterministic synthetic seed script for 6 demo Auth users and 71 Firestore documents.
- Guarded reset script that refuses production, non-demo projects and non-loopback hosts.
- Emulator-backed tests for Firestore rules, Storage rules, callable functions and script safety.
- Runtime validation schemas and typed services for auth, curriculum, users and public storage reads.
- Optional App Check foundation, disabled in emulator mode and unenforced.
- Development-only `/dev/firebase` configuration diagnostics route.
- `FIREBASE_SETUP.md`, `EMULATOR_GUIDE.md`, `FIREBASE_SECURITY_RULES.md` and `PHASE_02_REPORT.md`.

### Changed

- `.env.example` and `.gitignore` now cover emulator configuration and Firebase artifacts.
- `package.json`, `tsconfig.json`, ESLint and Vitest configuration account for Functions, scripts and
  emulator tests.
- Root TypeScript checks include the Functions package through a separate typecheck script.
- Domain types and validation now include board IDs, language codes, user roles, curriculum documents
  and account documents.

### Security

- Firestore and Storage rules are deny-by-default with an explicit catch-all denial.
- Roles, XP, coins, entitlements, relationships, consents, audit logs and answer keys are not
  client-writable or readable as appropriate.
- Answer keys are unreadable by every client, including administrators.
- Seed and reset scripts refuse production and non-demo environments.
- No live Firebase project, billing account, deployment, production credential or real student data
  was created or committed.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — 35 unit tests passed.
- `npm run test:firebase` — 36 emulator tests passed.
- `npm run functions:build` — passed.
- `npm run build` — passed.
- `npm run format:check` — passed.

### Notes

- Phase 2 is emulator-first only. No cloud resource was created or deployed.
- Authentication UI, content CMS, assessments, gamification business logic, payments, AI and mobile
  remain unimplemented.
- Phase 3 requires explicit owner approval.

## [0.1.0] — 2026-12-10

### Added

- Next.js 16 App Router foundation with React 19 and strict TypeScript.
- Tailwind CSS 4 setup through the Turbopack loader and provisional design tokens.
- ESLint, Prettier, Vitest and npm scripts for lint, typecheck, test, format and build.
- Typed application configuration for identity, grades, boards, languages and MVP scope.
- Four age-adaptive theme definitions and an exhaustively typed grade-to-theme mapping.
- Runtime grade validation with tests covering all classes, boundaries, numeric strings and invalid
  inputs.
- Temporary responsive development landing page with project identity, tagline, MVP scope, theme
  overview and honest implementation status.
- Root error boundary and not-found page.
- Reusable header, footer, badge and learning-stages components.
- Project documentation suite: vision, context, requirements, features, architecture, database
  schema, UI/UX, security, content policy, API contracts, testing, roadmap, progress, decisions,
  known issues and this changelog.
- `AGENTS.md` with instructions for future AI agents.
- `.env.example` with empty placeholders for future integrations.
- `.gitignore` rules for secrets, build output, dependencies, Firebase artifacts and test reports.
- Project-local Git repository.

### Changed

- Upgraded `@types/node` from the scaffold's `^20` to `^24` to match the Node 24 runtime and satisfy
  Vitest 5 peer requirements.
- Replaced the scaffold README with project-specific setup and status documentation.
- Added `poweredByHeader: false` to the Next.js configuration.

### Fixed

- Removed a runtime `new Date()` read from the prerendered footer after Next.js Cache Components
  rejected it, replacing it with an explicit copyright-year configuration value.
- Corrected the learning-stages import to read theme IDs from the domain types module.

### Security

- No Firebase project, credentials, payment keys or AI keys were created or committed.
- Environment template contains placeholders only.
- `.env*` files are ignored except `.env.example`.
- No real student data is used anywhere.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — 35 tests passed.
- `npm run build` — passed; `/` and `/_not-found` prerendered.
- `npm run format:check` — recorded in `docs/PROGRESS.md`.

### Notes

- Firebase, authentication, content, assessments, gamification, payments, AI and deployment are not
  implemented.
- Phase 2 requires explicit owner approval.
