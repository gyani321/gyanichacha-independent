# Changelog

All notable changes to this project are documented here. The project is pre-release and not deployed.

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
