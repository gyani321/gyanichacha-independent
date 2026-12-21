# Project Progress

Phase 12 Android · Debug APK built and verified. Platform 36 installed. No test device or AVD.

Phase 12 · Flutter student workflows, native shells, fixture tests and the Chrome to Dart synchronization harness are in the workspace. See the [matrix](PHASE_12_TEST_MATRIX.md) before relying on device behavior.

## Phase 11 · Production readiness

Phase 11 is locally complete. Local hosted build 231/231, 246 unit tests and 20 Firebase integration checks passed. See the test matrix for exact scope and remaining checks. No hosted acceptance or public launch. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Reporting and notifications

Completed and verified local [learning analytics and family reporting](PHASE_10_REPORT.md). See the [test matrix](PHASE_10_TEST_MATRIX.md) for 242 unit tests, 20 Firebase regressions, 278 direct-publishing workflow requests, reporting API and browser checks, 16 captures and 227 generated pages. Phases 9.2 and 9.3 are deferred by owner decision.

## Phase 9.1 · Curriculum tutor

Locally verified on 2026-12-20. [Phase report](PHASE_09_1_REPORT.md) and [test evidence](PHASE_09_1_TEST_MATRIX.md) cover 236 unit tests, authenticated API, five screenshots, 20 Firebase cases across two runs and a 209-page build. External AI remains disabled.

## Phase 8.3 · Direct publishing, editing and moderation

Locally verified on 2026-12-20. Chrome confirmed that the assessment report category fits and revision history distinguishes earlier releases. The matrix covers 43 scenarios with 21 screenshots.

Authorized authors can finish partially published work, save privately, publish updates, temporarily remove, archive and restore. Optional review supports legacy records. Super Admin controls permissions, holds, corrections and student reports. Question keys, published snapshots, active attempts, grades, rewards and membership classification remain protected.

[Local verification](PHASE_08_3_TEST_MATRIX.md) records 232 unit tests, 20 Firebase regressions, 278 API requests, existing CMS, membership and billing probes, Chrome evidence and build results. [Report](PHASE_08_3_REPORT.md) contains the hosted symptom diagnosis and owner-side steps. No live record was opened or changed. No migration or Phase 9 work was started.

## Phase 8.2 · Local payment infrastructure

Added local billing simulations with separate monetary records, provider verification, period-aware access, administrative controls and student order history. See [test results](PHASE_08_2_TEST_MATRIX.md). Hosted checkout and invoice generation stay disabled.

## Phase 8.1 · Membership and entitlements

Implemented local plan revision history, free-by-default access policies, scoped earned rights and gated student delivery. See the [test matrix](PHASE_08_1_TEST_MATRIX.md). Live acceptance remains with the owner.

## Phase 7.3 · local implementation

The CMS supports scoped draft recovery, review withdrawal, self-review for verified active Super Admin accounts, serial question creation and a class gap preview. See [report](PHASE_07_3_REPORT.md) and [test matrix](PHASE_07_3_TEST_MATRIX.md). Hosted records remain unchanged.


## Phase 7.2 · 2026-12-18

Applied the owner-approved academic identity to shared shells and redesigned the English and Hindi public site with locally hosted typography, a photographic hero and a labelled dashboard demonstration. See the [verification report](PHASE_07_2_REPORT.md).

## Phase 7 · 2026-12-18

Phase 7 now includes assessment publishing, student attempts, server grading, XP, GyaniCoins, achievements and redemption. See [Phase 7 verification](PHASE_07_REPORT.md) for the local test boundaries.

**Authoritative status:** This file records what is implemented and tested. Other documents may
describe proposed architecture; do not confuse the two.

## 1. Phase summary

| Phase                                                      | Status                                                                      |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| Phase 0 — Documentation and architecture                   | Complete                                                                    |
| Phase 1 — Next.js initialization and project foundation    | Complete                                                                    |
| Phase 2 — Firebase, emulators and security rules           | Complete for emulator-first scope; no live Firebase project                 |
| Phase 3 — Brand identity, design system, four previews     | Complete (owner-approved); brand is provisional pending owner review        |
| Phase 3.1 — Refinement (overflow, charts, dashboards)      | Complete 2026-12-11; validated (see §4b); brand still provisional           |
| Phase 4B.1 — Live Firebase integration preparation         | Complete 2026-12-11; cloud-dev only, nothing deployed (see §4c)             |
| Phase 4B.2 — Authentication system (emulator-first)        | Complete 2026-12-11; cloud creation disabled in app (see §4d)               |
| Phase 4B.3 — Parent accounts, eligibility, consent         | Complete 2026-12-11; emulator-only synthetic verification (see §4e)         |
| Phase 4B.4 — Academic onboarding & personalization         | Complete 2026-12-11; emulator-only, themes resolved (see §4f)               |
| Phase 4B.5 — Protected personalized dashboards             | Complete 2026-12-11; emulator-only, no fake metrics (see §4g)               |
| Phase 4B.6 — Security validation & cloud readiness         | Complete 2026-12-11; audit fixes applied, production blocked (see §4h)      |
| Phase 5A — Secure admin foundation                         | Complete 2026-12-11; emulator-only, read-only admin (see §4i)               |
| Phase 5B — Curriculum structure management                 | Complete 2026-12-11; emulator-only boards/grades/streams/subjects (see §4j) |
| Phase 5B.1A — System audit & stabilization planning        | Complete 2026-12-12; read-only, docs only (see §4k)                         |
| Phase 5B.1F — Cloud staging readiness                      | Complete 2026-12-12; readiness only, nothing deployed (see §4p)             |
| Phase 5 (5C–5I) — Multi-user educational CMS               | Complete 2026-12-12 at v0.12.0; emulator-only, website-managed (see §4q)   |
| Phase 5J — Real Spark integration & Blaze preparation      | Code complete 2026-12-13; nothing deployed/billed (see §4r)                |
| Phase 5J.1 — Trusted Next.js Spark backend                 | Complete 2026-12-13; live activation pending owner ADC/applies (see §4s)   |
| Phase 5J.2 — Simplified Academic Mgmt & Curriculum Explorer | Complete 2026-12-13; no cloud mutations (see §4t)                        |
| Phase 5J.3 — Explorer accordion redesign & persistence fix | Complete 2026-12-14; cloud root cause fixed, no cloud writes (see §4u)   |
| Phase 5J.4 — Unified admin UX & Content Studio             | Complete 2026-12-15; no cloud writes (see §4v)                             |
| Phase 5J.5 — Simplified auth & onboarding                  | Complete 2026-12-15; auto-provisioning, no cloud writes (see §4w)         |
| Phase 6 — Functional student learning system               | Complete 2026-12-15; real published-content learning, no cloud writes (see §4x) |
| Phase 6.1 - Hosted Spark MVP release candidate             | RC complete 2026-12-15; owner deployment checkpoint (see §4y)             |
| Phase 6.1 hotfix - Student dashboard layout                | Complete 2026-12-16 locally; pending owner commit + Render redeploy (§4z) |
| Phase 6.3A - Professional admin UI redesign                | Complete 2026-12-18 locally; pending owner commit + Render redeploy (§4z.2) |
| Phase 5B.1E — Integration testing & test hardening         | Complete 2026-12-12; Firebase 94/94 ×2, drives green (see §4o)              |
| Phase 5B.1D — Interaction & UI stabilization               | Complete 2026-12-12; F-01/F-08/F-09/F-11/F-12/F-14/F-15 (see §4n)           |
| Phase 5B.1C — Systematic authentication & navigation       | Complete 2026-12-12; resolver + role-aware guards (see §4m)                 |
| Phase 5B.1B — Persistent emulator storage & admin recovery | Complete 2026-12-12; F-02/F-06/F-07 fixed, drill verified (see §4l)         |
| Phases 4–12                                                | Not started                                                                 |

Phase 2 was explicitly authorized by the owner for emulator-first work only. It did not create a
cloud project, enable billing or deploy anything. Phase 3 was owner-approved and is complete as a
frontend-only phase: provisional brand, design system, bilingual landing page and four synthetic,
read-only class previews. No authentication, lessons, assessments, rewards, payments or AI were
built, and previews never read or write Firebase. See `docs/PHASE_03_REPORT.md` and
`docs/HANDOVER.md`.

## 2. Environment used

| Item                | Value                                                |
| ------------------- | ---------------------------------------------------- |
| OS                  | Windows 11 Home Single Language                      |
| Node.js             | v24.15.0                                             |
| npm                 | 11.12.1                                              |
| Git                 | 2.55.0                                               |
| Java                | 22.0.1                                               |
| Next.js             | 16.5.1                                               |
| React               | 19.3.1                                               |
| TypeScript          | 5.x strict                                           |
| Tailwind CSS        | 4.3.3                                                |
| ESLint              | 10.16.0                                              |
| Prettier            | 3.10.2                                               |
| Vitest              | 5.1.2                                                |
| Firebase CLI        | `firebase-tools` 15.39.0 (local)                     |
| Firebase project    | `demo-gyanichacha` (emulator only)                   |
| npm vulnerabilities | 0 reported by `npm audit --omit=dev` at install time |

`firebase-tools` warns that a future major version will require Java 25. Java 22 is sufficient for the
emulators used in Phase 2.

## 3. Implemented in Phase 1

### Application shell

- Next.js App Router with `src/` directory and `@/*` import alias.
- Root layout with metadata, skip link, header, main landmark and footer.
- Temporary responsive development landing page containing the project name, description, tagline,
  MVP scope, four theme summaries and an honest implementation-status panel.
- Route error boundary and not-found page.
- Tailwind CSS 4 via `@tailwindcss/turbopack`.
- Provisional semantic design tokens in `src/styles/tokens.css`.
- Reduced-motion media query, visible focus styles and accessible skip navigation.

### Configuration and themes

- `src/config/app.ts`, `grades.ts`, `boards.ts`, `languages.ts`, `mvp.ts`.
- `src/types/domain.ts` with compile-time unions for grades, themes, boards, languages and roles.
- Four theme definitions and an exhaustive `Record<Grade, LearningThemeId>` mapping.
- Runtime grade parsing, strict throwing lookup, nullable lookup and type guards.
- No visual theme system yet; that belongs to Phase 3.

### Tooling and documentation

- ESLint, Prettier, Vitest, strict TypeScript and npm validation scripts.
- Full `docs/` suite, `AGENTS.md`, `README.md`, `.env.example` and hardened `.gitignore`.
- Project-local Git repository with no remote and no push.
- 35 unit tests covering the grade-to-theme mapping.

## 4. Implemented in Phase 2

### Firebase packages and project configuration

- Root dependencies: `firebase` 13.5.0, `firebase-admin` 14.6.0, `zod` 4.6.7 and `server-only`.
- Root dev dependencies: `firebase-tools` 15.39.0, `@firebase/rules-unit-testing` 6.0.0, `tsx` and
  `cross-env`.
- Separate `functions/` package with `firebase-functions` 7.4.0.
- `firebase.json` with Auth 9099, Firestore 8080, Functions 5001, Storage 9199 and UI 4000.
- `.firebaserc` pinned to `demo-gyanichacha`.
- Firestore and Storage emulator data was in memory in Phase 2; since Phase 5B.1B the launcher
  persists validated exports outside Git (see §4l). No exports are committed.

### Environment separation

- `.env.example` template with empty placeholders.
- `.env.emulator.example` with synthetic emulator values.
- Local `.env.local` with synthetic values only; excluded from Git.
- Lazy environment resolution in `src/lib/firebase/config.ts`.
- Emulator mode requires the demo project, development environment, emulator flag and loopback hosts.
- Emulator mode is rejected in production.
- Production/staging requires complete client configuration and a non-demo project.
- Admin credentials, AI keys and payment secrets must remain server-only.

### Client and Admin SDK foundations

- Browser-only, lazily initialized client SDK with a hot-reload guard.
- Client connections to Auth, Firestore, Storage and Functions emulators.
- `server-only` Admin SDK entry point for Next.js server code.
- `admin-core.ts` implementation for trusted `tsx` scripts, with ADC and optional explicit
  credentials.
- Partial explicit Admin credentials are rejected.
- Typed serializer, validation and error helpers.
- Minimal services for auth, published curriculum, users and approved public storage reads.
- No authentication UI, CMS, assessment, gamification, payment or AI feature was built.

### Firestore and Storage rules

- Deny-by-default rules in `firestore.rules` and `storage.rules`.
- Published public curriculum is readable; drafts are admin-only; curriculum writes are denied.
- Owner, linked-parent, assigned-teacher and admin access boundaries are enforced.
- Roles, account status, XP, coins, levels, streaks, relationships, consents, ledgers, rewards,
  subscriptions, entitlements and audit logs are not client-writable.
- `questionKeys` are unreadable and unwritable by every client, including admins.
- Public curriculum Storage files are read-only; private, premium, draft and unapproved paths are
  protected; all client uploads are denied.
- Composite index proposals include `status`, `visibility` and the main curriculum/relationship query
  shapes. They are not deployed.

### Cloud Functions foundation

- `functions/` package with strict TypeScript and CommonJS output to `functions/lib`.
- Exactly two callables:
  - `healthCheck` — unauthenticated liveness response with no secrets.
  - `getAuthenticatedContext` — authenticated UID, validated role, email-verified flag and auth time.
- Shared runtime safety, error, logging, validation and authentication middleware.
- No future business function, trigger, scheduled job or external integration.

### Seed and reset tooling

- Emulator guard rejecting production, non-demo projects, disabled emulator mode and non-loopback
  hosts.
- Deterministic seed of 6 synthetic Auth users with custom claims and 71 Firestore documents.
- Synthetic CBSE Classes 6–8 Mathematics/Science samples, one private draft, a question key,
  relationships, consent, entitlement, ledgers, leaderboard, reward catalogue, notification, platform
  setting and audit record.
- Idempotent reset of seeded collections and demo Auth users.
- Storage objects are not deleted by reset, and the script states this.
- All seed content is fictional, development-only and not curriculum-verified.

### App Check and diagnostics

- Optional reCAPTCHA Enterprise App Check foundation.
- App Check is disabled in emulator mode and unenforced in Phase 2.
- Development-only `/dev/firebase` configuration page; returns 404 in a production build.
- The page does not expose credentials or student data and does not claim a live connection.

## 4a. Implemented in Phase 3

### Brand and design system

- Provisional brand identity: “GyaniChacha”, tagline “Har Class Ka Smart Learning Partner”, purple
  primary with amber accent, open-book-and-star mark, and an original mascot (“Chacha”) in five
  expressions. Assets are generated reproducibly by `scripts/generate-brand-assets.mjs` into
  `public/assets/brand/`; the same artwork is mirrored by React components in
  `src/components/brand/`. Brand approval remains an owner decision before launch.
- Semantic design tokens in `src/styles/tokens.css` (canvas/surface/ink/muted, brand, accent,
  success/warning/danger, chart accents, radius, shadow, motion) with four theme override classes.
- Self-hosted typography via `@fontsource-variable` packages: Plus Jakarta Sans (display), Inter
  (body), Noto Sans Devanagari (Hindi fallback with taller line-height).
- Reusable component set in `src/components/ui/` (original SVG icon set, badges, buttons, cards,
  progress, charts with screen-reader tables, modal on native `<dialog>`, tooltip, XP display,
  learning path, subject cards, empty/loading/error states) plus `Logo`/`Mascot` brand components.
  No Framer Motion; lightweight CSS motion is disabled under `prefers-reduced-motion`.

### Internationalization

- `next-intl` 4.17.2 with `localePrefix: "always"`, locales `en`/`hi`, default `en`, `NEXT_LOCALE`
  cookie, `src/proxy.ts`, and full English/Hindi dictionaries in `messages/en.json` and
  `messages/hi.json` with enforced key parity. Static rendering uses `next/root-params`.

### Public site and previews

- Localized routes under `src/app/[locale]/`: `(public)` group (header, mobile menu, language
  switcher, footer, full landing page with sections A–L, FAQ JSON-LD) and `(dashboard)` group
  (preview index + `/preview/class/1..12`).
- Four genuinely distinct dashboards (picture-grid, mission-map, sidebar dashboard, compact
  workspace) selected by the typed theme configuration in `src/themes/`; the exhaustive
  grade-to-theme mapping is unchanged.
- Preview toolbar with class selector, previous/next class, and an accessible details dialog;
  every preview is labelled synthetic/read-only and never calls Firebase.
- SEO foundation: localized metadata, canonicals/alternates, OG/Twitter cards, `robots.ts`,
  `sitemap.ts`; previews are `noindex`. `/dev/firebase` remains development-only (404 in production).

## 4c. Implemented in Phase 4B.1 (live Firebase integration preparation)

Owner-directed; the live Spark project `gyanichacha-913e9` already existed (owner-created).
No cloud resources were created, nothing was deployed, no accounts were created/imported.

- **Config retrieved read-only** via `npx firebase apps:sdkconfig WEB … --project
gyanichacha-913e9` and `firestore:databases:list` (default database, STANDARD/FIRESTORE_NATIVE).
  Web values live only in git-ignored `.env.cloud.local`; `.env.cloud.example` is the committed
  placeholder template.
- **Two explicit dev modes** (`scripts/dev-mode.mjs`, port 3001, never simultaneous):
  `npm run dev:local` (emulator default, `.env.local`, `demo-gyanichacha`) and
  `npm run dev:cloud` (`.env.cloud.local`, requires `NEXT_PUBLIC_FIREBASE_CLOUD_DEV=true`,
  `development`, project-locked). The launcher clears `.next/dev` at startup (client chunks inline
  `NEXT_PUBLIC_*` per mode). Mode resolution in `src/lib/firebase/{emulators,config}.ts` rejects
  conflicting flags, foreign projects, and flag-less cloud targeting — no silent fallback.
- **Spark scope:** Auth + Firestore initialize in cloud-dev; Storage/Functions accessors throw a
  clear deferred error; Storage bucket not required; `measurementId` preserved, Analytics never
  initialized. Seed/reset scripts explicitly refuse cloud-dev (emulator guard + demo locks).
- **Diagnostics:** `/[locale]/dev/firebase` now shows mode/app env/emulator/cloud-dev/project/
  endpoint/analytics status and runs a browser probe separating SDK initialization, network
  outcome and rules decisions. Verified live 2026-12-11: cloud probe → Auth/Firestore init ok,
  read **permission-denied** (reachable; no rules deployed yet — expected); emulator probe →
  request succeeded. Production route still 404 (verified on prod build).
- **Bug found & fixed during verification:** dynamic `process.env[key]` reads defeated Turbopack
  client inlining (empty browser config in cloud-dev). Config now reads env via static accesses
  (`getFirebaseEnvRecord`) in browser paths.
- **Tests:** 6 new mode-resolution unit tests (`tests/config/firebase-mode.test.ts`) + 1 cloud-dev
  refusal test in the emulator guard suite. Totals: 71 unit, 37 emulator tests.
- **Docs:** competitive-examination expansion recorded as future, unimplemented scope
  (`DATABASE_SCHEMA.md` §8, `ROADMAP.md`); schema only — no courses/theme/Mission Achievers code.

## 4d. Implemented in Phase 4B.2 (authentication system)

Emulator-first, bilingual; see `docs/AUTHENTICATION.md` and `docs/PHASE_04B2_REPORT.md`.

- **Service** (`src/services/auth/`): email registration (optional display name, verification
  send), login, Google popup sign-in, verification resend/refresh, generic password reset,
  logout, auth-state subscription, remember-me persistence. Safe error taxonomy (credential
  failures generic; reset anti-enumeration). No tokens/passwords stored manually; no Firestore
  profiles or roles created.
- **Context:** `AuthProvider`/`useAuth` (initializing/unauthenticated/authenticated/
  verification-required/error; onboarding reserved for 4B.3), 60s resend cooldown, unsubscribe
  on unmount, no protected-content flash. Mounted in `(public)` + `(auth)` layouts only.
- **Pages EN+HI:** `/login`, `/register`, `/forgot-password`, `/verify-email`, `/account`
  (temporary, guard-redirecting). Header/mobile sign-in placeholders replaced with live links.
- **Eligibility:** adult synthetic-test-account confirmation gates registration + Google;
  minors get a guardian-coming-soon panel (no child data, no fake consent, no age inferred).
  Client gating limitation documented (direct API bypass needs launch controls).
- **Cloud restriction:** credential operations refuse outside emulator mode; verified live in
  cloud-dev (notice + refusal, no account created).
- **Tests:** 5 unit (error mapping/policy) + 7 Auth-Emulator integration; browser drive 15/15
  (register→verify→account, persistence, logout/guard, generic errors, Google popup, reset);
  auth overflow 21/21. Totals: 76 unit, 44 emulator tests. Screenshots in
  `docs/screenshots/phase4b2/`.

## 4e. Implemented in Phase 4B.3 (provisioning, guardians, consent)

Emulator-only; see `docs/ACCOUNT_ARCHITECTURE.md`, `docs/PARENTAL_CONSENT.md`,
`docs/PHASE_04B3_REPORT.md`.

- **Server provisioning callables** (Admin SDK, backend emulator-guarded):
  `requestAccountProvisioning` (idempotent by UID, verified email required, strict schemas,
  server-set student/parent claims only), `getMyAccount`, `createGuardianLearnerProfile`
  (deterministic learner ID from parent+idempotency key; atomic profile+link+consent+audit),
  `syntheticVerifyGuardian` (emulator-only fixture, no client verified flag),
  `grant/decline/withdrawLearnerConsent`, `getGuardianDashboard` (server-computed effective
  access). Learner profile IDs are independent of Auth UIDs; minors have no Auth identity.
- **Consent state machine:** `pending_verification → pending_consent → granted`, decline from
  pending states, withdraw/expire terminal from granted; append-only history + audit logs;
  365-day dev expiry. Pending/declined/withdrawn/expired never grant access.
- **Rules:** `hasActiveParentLink` now also requires granted, unexpired consent
  (`consent_{studentId}`); client writes to roles/links/consents/profiles remain denied.
  Rules changed locally only — not deployed.
- **UI EN+HI:** eligibility extended (adult learner / parent / minor→guardian-managed),
  `/account` provisioning panel, `/parent` dashboard foundation (add fictional learner,
  synthetic verify, grant/decline/withdraw, effective-access display; all labelled synthetic).
- **Tests:** 7 state-machine/guard unit tests; 10 provisioning callable integration tests;
  6 consent rules tests; browser parent drive 9/9. Totals: 81 unit, 60 emulator tests.

## 4f. Implemented in Phase 4B.4 (academic onboarding)

Emulator-only; see `docs/ACADEMIC_ONBOARDING.md` and `docs/PHASE_04B4_REPORT.md`.

- **Callables:** `getOnboardingState`, `saveOnboardingProgress`, `completeOnboarding`
  (idempotent), `updateAcademicPreferences` — server rechecks auth, verified email,
  provisioning, link + granted/unexpired consent on every call; strict allowlists reject
  invalid boards/grades/streams/languages and privilege injection.
- **Schema:** `studentProfiles` extended with program/board/grade/stream/languages/
  preferences/academicYear + `onboarding{status,schemaVersion,currentStep,timestamps}`.
- **UI:** `/[locale]/onboarding` wizard (pathway incl. coming-soon competitive programs →
  board/class → stream 11–12 → languages → preferences → review), resumable server saves,
  completion summary with existing theme resolution (grade → 4 themes) + preview link.
- **Curriculum honesty:** `src/config/onboarding.ts` (+ Functions mirror, parity-tested);
  content-available badge only for CBSE 6–8 MVP. React Bits/Motion deferred (recorded).
- **Tests:** 5 config/validation unit tests, 8 onboarding integration tests, browser drive
  4/4 (adult 11+Science → Future Achievers; guardian Class 2 → Little Explorers; overflow 0).
  Totals: 88 unit, 68 emulator tests. Screenshots in `docs/screenshots/phase4b4/`.

## 4g. Implemented in Phase 4B.5 (protected personalized dashboards)

Emulator-only; see `docs/DASHBOARD_ARCHITECTURE.md` and `docs/PHASE_04B5_REPORT.md`.

- **`getPersonalizedDashboard` callable:** discriminated server authorization
  (unverified/not-provisioned/blocked/forbidden/learner-required/consent-required/
  onboarding-incomplete/ok), rechecked every load incl. focus refetch; returns only
  render fields + stored economy counters (zeroed) + curriculum availability + theme ID.
- **Routes:** `/[locale]/dashboard` (adult own / guardian `?learnerId=`), `/[locale]/profile`
  (settings via `updateAcademicPreferences`, major-change confirmation, theme follows grade),
  `/parent` extended with per-learner dashboard links. Public previews unchanged.
- **Learner switching:** state keyed/cleared per uid+learner, in-flight cancellation,
  withdrawal detected on refetch drops displayed data (documented cache limits).
- **Tests:** +1 unit (server theme/availability parity), +6 dashboard integration,
  browser drive 14/14 (4 grade themes, profile re-theme, guardian + withdrawal).
  Totals: 89 unit, 74 emulator tests. Screenshots in `docs/screenshots/phase4b5/`.

## 4h. Phase 4B.6 security audit (findings & fixes)

Emulator-only audit; see `docs/SECURITY_AUDIT.md`, `docs/CLOUD_DEPLOYMENT_PLAN.md`,
`docs/PHASE_04B6_REPORT.md`. No critical/high defects in the implemented system.

- **Fixed (Medium):** missing security headers — env-aware CSP + nosniff / Referrer-Policy /
  X-Frame-Options / Permissions-Policy (HSTS in production) in `next.config.ts`; Google
  sign-in allowances (`apis.google.com`) verified in-browser after an initial CSP breakage.
- **Fixed (Low):** `users`/`studentProfiles` client self-create rules removed (server
  provisioning only) + regression test in `consent.rules.test.ts`.
- **Accepted/documented:** registration email enumeration (Firebase-inherent); display-only
  read inconsistency window in `getGuardianDashboard`; dev-tree audit findings via
  `firebase-tools` (production audits 0; no `--force` fixes applied).
- **Deferred production controls:** token revocation on withdrawal, cache purge, deletion/
  retention, real guardian verification, App Check enforcement, ADC credentials.

## 4i. Implemented in Phase 5A (admin foundation)

Emulator-only; see `docs/ADMIN_ARCHITECTURE.md`, `docs/ADMIN_SETUP.md`,
`docs/PHASE_05A_REPORT.md`.

- **Permissions:** super-admin/admin/editor/reviewer extending existing roles
  (`USER_ROLES` += `super-admin`, `editor`); pure permission matrix, unit-tested.
- **Callables:** `getAdminContext`, `getAdminOverview` (bounded counts + recent audit),
  `listAdminUsers` (paginated, role/status filters, no email/tokens/evidence),
  `listAdminAuditLogs` — all recheck verified+active+stored-role permission server-side.
- **Bootstrap:** `npm run admin:bootstrap` — demo-guard refuses live projects (verified
  exit 1), promotes only a designated verified synthetic identity, idempotent, audited.
- **UI:** `/[locale]/admin` shell (collapsible sidebar, mobile drawer, identity/role,
  language switcher, logout), `/admin/login` (no public registration), Overview/Users/
  Audit pages; remaining modules labelled coming-soon. No curriculum CRUD yet.
- **Tests:** 4 permission unit tests, 9 admin integration tests, browser drive 8/8
  (bootstrap promote+idempotent, overview, directory field-exclusion, audit, student
  denial, overflow 0). Totals: 93 unit, 84 emulator tests.

## 4j. Implemented in Phase 5B (curriculum structure management)

Emulator-only; see `docs/CURRICULUM_ARCHITECTURE.md` and `docs/PHASE_05B_REPORT.md`.

- **Callables:** CRUD-lite (create/update/archive/restore, no deletes) for boards,
  gradeConfigs, streams, subjects, curricula + generic record read. Writes require
  `content.write` (super-admin/editor); reads `content.read`. Transactional slug-ID
  create-if-absent (concurrent-duplicate safe), reference validation, archive dependency
  guards, audit entries. Seeded shapes preserved; new records are private drafts.
- **Schema:** existing collections extended; new `gradeConfigs`/`streams` (default-deny);
  composite indexes prepared locally (not deployed).
- **UI:** `/admin/boards|classes|streams|subjects|curriculum` activated with search,
  filters, add/edit forms, archive confirmation, permission-aware controls (EN/HI).
- **Tests:** 10 curriculum integration tests (permissions, concurrency, stream rules,
  archive guards, audit, unpublished exposure); browser drive 7/7. Totals: 93 unit,
  94 emulator tests. Screenshots in `docs/screenshots/phase5b/`.

## 4k. Phase 5B.1A system audit (read-only, 2026-12-12)

No implementation, migration, deployment, billing, commit or push. Five audit/planning documents
were added; `HANDOVER.md` and this file were updated. See:

- `docs/SYSTEM_AUDIT.md` — state, evidence, findings register, Super Admin root cause.
- `docs/ROUTE_INVENTORY.md` — every route, guard and permission.
- `docs/INTERACTION_AUDIT.md` — classified navigation/interaction inventory and recommended journeys.
- `docs/FIREBASE_ARCHITECTURE_REVIEW.md` — options A–D, recommendation, Flutter implications.
- `docs/STABILIZATION_PLAN.md` — prioritized P0–P3 tasks and the `D:\GyaniChacha\emulator-data`
  persistence workflow.

**Verified this pass:** `npm run lint` ✓, `npm run typecheck` ✓, `npm run test` ✓ (10 files,
93 tests). `npm run test:firebase` (last recorded 94/94) and `npm run build` were not re-run: no
emulators were running and heavy runs were out of scope. A bootstrap probe with emulators stopped
exited 1 with "No emulator user…" and wrote nothing.

**Primary findings:** emulator state loss destroys admin identities (no import/export persistence;
reset deletes `@example.test` users); seeded `admin@example.test` is role `admin`, not `super-admin`;
admin overview refetches continuously; post-login routing is role-blind with no admin entry point;
admin/dashboard/onboarding/profile show guardian-consent copy to staff, creating loops; editor/
reviewer can enter the admin shell but Overview/Users/Audit deny them; parent dashboard and verify
page have permanent error states; public/account copy is stale; mobile/collapsed admin navigation
has accessibility gaps; rules only recognize the `admin` claim.

**Recommendation:** persist emulator data now (Option A); keep real Auth/Firestore + local Next
backend (Option B) as a read-only spike only; plan deployed Functions on Blaze (Option C) when remote
multi-device testing is approved; reject an external backend (Option D). Flutter should use the
Firebase-native Option C shape. Do not start Phase 5C or deploy/bill without owner approval.

## 4l. Phase 5B.1B persistent emulator storage & admin recovery (2026-12-12)

Owner-approved stabilization pass fixing **F-02, F-06 and F-07 only** from
`docs/SYSTEM_AUDIT.md`. No roadmap advancement, cloud resource, deployment, billing, commit or push.
See `docs/PHASE_05B1B_REPORT.md`.

### Persistence

- New launcher `scripts/emulator-data.mjs` + `scripts/lib/emulator-data.mjs`. Default data root
  `D:\GyaniChacha\emulator-data` with `current/`, `snapshots/` and `quarantine/`; override via
  `GYANICHACHA_EMULATOR_DATA_DIR` (env or `.env.local`); disk guard
  `GYANICHACHA_EMULATOR_MIN_FREE_MB` (default 2048).
- The launcher refuses a data path inside the Git working tree, locks every operation to
  `demo-gyanichacha`, refuses cloud-dev, reports occupied ports with PIDs, builds Functions, imports
  the last valid export, exports `current/` on graceful shutdown and validates the result.
- Invalid exports are quarantined (never deleted); the newest valid snapshot is restored. Empty
  `current/` is treated as a clean first start, not corruption. The launcher never seeds or resets.
- Snapshots are timestamped and validated before success. Automatic rotation keeps five and only
  removes `auto` snapshots; manual/protected/quarantined snapshots are never removed. Failed
  snapshots leave the previous good data untouched.
- `firebase:reset` now requires an explicit `--yes` and does not modify saved exports.

### Commands and diagnostics

- `firebase:emulators` (persistent, builds Functions), `firebase:emulators:fresh`,
  `firebase:backup`, `firebase:restore`, `firebase:doctor`, `admin:doctor -- --email <email>`.
- `scripts/bootstrap-admin.ts` now preflights Auth/Firestore/Functions, distinguishes unreachable
  emulators from a genuinely missing identity, refuses learner/parent conversion and non-active
  accounts, verifies the custom claim write and reports permission-update failures separately.
- `scripts/admin-doctor.ts` is read-only: identity/UID, verification, disabled state, `users/{uid}`,
  stored role/kind/status, custom claim, mismatches. It prints no passwords or tokens.
- `scripts/check-test-ports.mjs` makes `test:firebase` refuse while the persistent suite holds ports;
  isolated tests always use their own in-memory suite and never import/export persistent data.

### Verification drill (2026-12-12)

| Step                    | Observed                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Clean first start       | Built Functions, created layout on D:, started empty (no import), all ports ready                                         |
| Synthetic admin         | `drill.admin@example.test`, UID `svTHkuyE9mSLwy3J9eFrwUJ6QrYi`, verified email                                            |
| Doctor before bootstrap | Identity found, `users` MISSING, claim none, verdict NOT READY (exit 1)                                                   |
| Bootstrap               | Promoted to `super-admin`; doctor then READY, claim + stored role agree                                                   |
| Idempotency             | Second bootstrap re-applied the role, no duplicate/conflict, exit 0                                                       |
| Curriculum record       | Created `boards/drill_board_5b1b` (`DRILL`, `draft`)                                                                      |
| Manual backup           | `2026-12-12T05-33-17-711Z-drill-manual`, verified, count 1 manual                                                         |
| Restart                 | Imported `current/`; UID, role, claim, `users` doc and `boards/drill_board_5b1b` preserved                                |
| Corrupt export          | Invalid metadata quarantined as `2026-12-12T05-35-04-946Z-invalid-export`; restored newest valid snapshot; data preserved |
| Learner conversion      | Bootstrap refused `adult-learner` account (exit 1), no write                                                              |
| Live target             | Bootstrap refused `gyanichacha-913e9` (exit 1, demo-only message)                                                         |
| Repo-internal data dir  | Launcher refused a path inside the working tree (exit 1)                                                                  |
| Tests while suite up    | `test:firebase` refused, listing occupied ports + PIDs (exit 1)                                                           |

Graceful interactive `Ctrl+C` triggers `--export-on-exit`; however, an externally sent `SIGINT`
(verified experimentally), `taskkill`, a closed terminal or power loss terminates without the
export. Automated delivery of a console `Ctrl+C` to a background process on Windows is not reliable,
so the drill used `firebase:backup` (verified snapshot + `current/` refresh) before stopping and
then confirmed restart import and client sign-in. Documented in `EMULATOR_GUIDE.md`.

### Verification results

- `npm run lint` ✓, `npm run typecheck` ✓ (root + Functions).
- `npm run test` ✓ — 10 files, 93 tests.
- `npm run test:firebase` — latest full run: **92 passed / 2 timeout failures (94 total)**;
  targeted reruns: curriculum 10/10, onboarding 7/8 (one marginal 30s timeout, calls completed).
  No assertion failures; see KNOWN_ISSUES #38.
- `npm run build` ✓ — Next.js 16.5.1 production build (95 static pages).
- `firebase:doctor` ✓ clean start/ready, invalid export detected/quarantined, backup count correct.
- `admin:doctor` ✓ distinguishes unreachable emulators, missing identity, missing profile, ready.

Not done: F-15 (admin retry states) and the P1 role-routing work remain open and were outside the
approved scope.

## 4m. Phase 5B.1C systematic authentication & navigation (2026-12-12)

Owner-approved first third of the combined 5B.1C+5B.1D+5B.1E sprint. See
`docs/PHASE_05B1C_REPORT.md` and `docs/SPRINT_TRACKER.md`.

- **Resolver:** `src/lib/auth/resolve-home.ts` — typed `resolveHome` decision matrix
  (unauthenticated/admin-login, auth-error, account-unavailable, unverified, blocked,
  unprovisioned, student onboarding states, parent, staff landings), `sanitizeReturnPath`
  (open-redirect rejection), `adminLandingPath`/`canAccessAdminPath` permission checks.
  `src/services/accounts/home-service.ts` fetches authoritative state (getMyAccount /
  getAdminContext / getOnboardingState) and delegates; login + Google registration route through it.
- **Account page:** staff see role + admin-workspace CTA (no provisioning/onboarding actions);
  blocked accounts see a suspended panel; backend-unavailable shows Retry (not type selection);
  auth-error shows a recoverable panel instead of a login redirect loop.
- **Admin shell:** permission-filtered navigation (`src/config/admin-navigation.ts`); editor/
  reviewer redirected from `/admin` to `/admin/boards`; unauthenticated → `/admin/login`;
  permission-denied vs unavailable distinguished, both with Sign out (+ Retry when unavailable).
- **Guards:** onboarding wizard and profile detect staff at boot and show admin messaging instead
  of guardian-consent copy; dashboard splits `forbidden`/`consent-required`/`blocked-account`;
  blank `?learnerId=` normalized in dashboard/profile.
- **Verified:** lint ✓ typecheck ✓ unit **111/111** (18 new resolver/nav/parity tests in
  `tests/config/resolve-home.test.ts`). Browser journeys deferred to 5B.1E evidence.

## 4n. Phase 5B.1D interaction & UI stabilization (2026-12-12)

Second third of the combined sprint. See `docs/PHASE_05B1D_REPORT.md`.

- **F-01:** `useAdminLoader` rewritten — loader kept in a ref (effect-updated), loads run once per
  mount, explicit `reload()` for retry/mutations, stale responses dropped via
  `createLatestRequestGuard` (`src/components/admin/latest-request-guard.ts`, unit-tested).
- **F-08:** parent dashboard gains an explicit load-failed state with Retry/Back-to-account;
  sequence-guarded reloads; permission-denied remains a distinct panel.
- **F-11:** verify page renders a recoverable error panel on auth-state error (no indefinite
  "redirecting").
- **F-15:** retry actions on admin overview, users, audit logs, and all five curriculum managers.
- **F-09:** obsolete EN/HI copy fixed in both locales (parent accounts exist in dev build,
  guardian-managed onboarding available, dashboard ready after onboarding, server-side resume
  saves); unused `common.soonHint` removed. Legitimate future copy (lessons, chapters,
  assessments, gamification, premium) retained and clearly marked.
- **F-12:** mobile menu focus trap + scroll lock; admin drawer Escape/focus-return; collapsed
  sidebar labels.
- **F-14/F-13:** version **0.11.0** aligned (root + functions manifests + CHANGELOG); ADR-034
  records that Firestore rules keep the legacy `admin` claim and privileged ops stay
  callable-only.
- **Verified:** lint ✓ typecheck ✓ unit **114/114**. Browser regression evidence in 5B.1E.

## 4o. Phase 5B.1E integration testing & test hardening (2026-12-12)

Third third of the combined sprint (v0.11.0). See `docs/PHASE_05B1E_REPORT.md`,
`docs/QA_TEST_RESULTS.md`, `docs/STABILIZATION_SPRINT_REPORT.md`.

- **Root cause (measured):** first-hit callable cold starts 8–17s per function + intermittent
  `Failed to load function`; curriculum fixtures cascade-failed when the concurrent-create test
  was aborted. No assertion failures ever observed.
- **Hardening:** `tests/firebase/global-setup.ts` (healthCheck readiness + warm all 44 callables),
  `tests/firebase/callable-helper.ts` (60s bounded attempts, one transport-only retry),
  measured timeouts (onboarding consent + curriculum boundary tests → 120s), `hookTimeout` 60s.
- **Results:** unit **114/114** ✓ · Firebase **94/94 twice consecutively** (351s/490s) ✓ ·
  lint/typecheck/build ✓ · browser drives auth 15/15, onboarding 4/4, dashboard 14/14,
  parent 9/9, admin 8/8, curriculum 7/7, overflow 84/84 ✓.
- **App fix from evidence:** login resolver bounded to 4s with `/account` fallback (BUG-14);
  drives switched from fixed sleeps to state-based waits.
- **Persistence:** pre-test manual backup; isolated runs never touched persistent data;
  restart re-verified (UID/claim/record/login). Interactive Ctrl+C export remains NOT TESTED
  in automation (documented limitation).
- **Security:** zero diff to rules/`functions/src`; secret scan clean; no cloud mutation.

## 4p. Phase 5B.1F cloud readiness (2026-12-12)

Readiness only — no deploy/billing/cloud writes. See `docs/PHASE_05B1F_REPORT.md` (16-deliverable
report) plus `CLOUD_STAGING_GUIDE`, `CLOUD_FUNCTIONS_INVENTORY`, `CLOUD_AUTH_SETUP`,
`CLOUD_SECURITY_CHECKLIST`, `FIREBASE_COST_ESTIMATE`, `CLOUD_DEPLOYMENT_RUNBOOK`,
`CLOUD_ROLLBACK_PLAN`.

- **Preflight verified (read-only):** CLI owner login; sole project `gyanichacha-913e9`;
  WEB app “GyaniChacha Web”; Firestore `(default)` STANDARD **asia-south1**, freeTier true;
  `functions:list` failed via CLI (none verified); buckets/providers/billing/APIs need Console.
- **Env hardening:** staging locked to `gyanichacha-913e9`; production must differ; emulator
  rejected under staging (client + Functions runtime); verify page hides emulator note in cloud.
- **Key blocker:** accounts-domain callables (13) are emulator-gated (`assertSyntheticEmulatorOnly`)
  — need reviewed gate split before deploy; admin/curriculum/auth/health deployable as-is.
  Functions region should move us-central1 → asia-south1 at deploy time.
- **Costs:** controlled staging ≈ ₹0–₹200/mo inside Blaze no-cost quotas (assumptions stated);
  budget alerts do not auto-stop billing.
- **Verified:** lint ✓ typecheck ✓ unit **128/128** · emulator-guard **6/6** · build ✓.
  Full suite not re-run (no logic changes beyond env guard; 5B.1E 94/94×2 stands).

## 4q. Phase 5 (5C–5I) multi-user educational CMS (2026-12-12, v0.12.0)

Emulator-only; all content operations through the website (see `docs/PHASE_05_COMPLETE_REPORT.md`,
`docs/CMS_ARCHITECTURE.md`, tracker `docs/PHASE_05_MASTER_TRACKER.md`). No cloud deploy/billing.

- **5C** chapters/topics CRUD + cascade selectors · **5D** videos (verified MP4/WebM upload +
  validated YouTube links) · **5E** notes/lessons/resources (structured blocks, PDF/image
  pipeline) · **5F** question bank (7 types, answer keys in `questionKeys`, duplicate detection)
  + question sets · **5G** review (assigned, no self-review) → super-admin publish with
  `publishedContent` projection, immutable versioned revisions · **5H** bulk CSV/JSON import
  (dry-run, idempotent) · **5I** contributor apply→approve-with-scopes→studio, suspension,
  notifications, grouped permission-filtered admin nav, CMS overview. 38 new callables (83 total).
- **Contributor = dedicated non-admin role** (ADR-035) with `content.read` only; scopes in
  `contributorProfiles/{uid}` enforced server-side per request.
- **Verified (final closure runs):** lint ✓ (0 warnings) · typecheck ✓ · unit **142/142** ·
  Firebase **104/104** (704s; attempt 1 crashed `0xC0000409` in warm-up, retry green) ·
  production build ✓ (149 pages) · CMS browser drive **13/13** (all via UI).
- **Persistence:** manual backup `2026-12-12T15-13-40-145Z-phase5-drive-complete-manual`;
  suite stopped cleanly after isolated tests; `current/` valid (doctor ready). Next start:
  `npm run firebase:emulators` (imports `current/`; functions may need a watcher touch if the
  initial 10s load timeout hits under memory pressure).
- **Open items:** `0xC0000409` environment crash (BUG-20); interactive Ctrl+C export NOT TESTED
  in automation; malware scanning + cloud gate-split/region/deploy remain production blockers.

## 4r. Implemented in Phase 5J (real Spark integration + Blaze preparation, 2026-12-13)

Owner-directed after postponing Blaze (₹3,000 prepayment). See `docs/PHASE_05J_REPORT.md`,
`docs/FIREBASE_SPARK_INTEGRATION.md`, `docs/FIREBASE_CAPABILITY_MATRIX.md`,
`docs/SPARK_TO_BLAZE_UPGRADE.md`, tracker `docs/PHASE_05J_TRACKER.md`.

- **Cloud Auth enabled** in cloud-dev/cloud modes (email/password, Google, verify/resend/refresh,
  reset, remember-me, logout); emulator-specific copy conditionalized out of cloud UI. No accounts
  created/emails sent by automation; Console provider setup + manual battery pending owner.
- **Capability system** (`src/lib/firebase/capabilities.ts`): Spark = Auth + Firestore client only;
  Functions/Storage/CMS/provisioning fail closed until verified-deploy flags; synthetic guardian
  verification emulator-only forever. Wired into client accessors, home-service, account hub.
- **Resolver/hub:** explicit `AccountAccessState`s; verified cloud users park at `/account`
  (`awaiting-backend-provisioning`, zero Functions calls) with the restricted `CloudAccountHub`.
- **Gate split:** `assertBackendAccountAccess` (default-deny `stagingTesters/{uid}` + deploy flag
  + allowlisted staging project) for ordinary accounts/admin/CMS callables;
  `syntheticVerifyGuardian` unchanged emulator-only. Pure predicate in `state-machine.ts`.
- **Region/resources:** asia-south1 everywhere (backend options `minInstances 0, maxInstances 10,
  256MiB, 60s`; client/tests/scripts constants). Emulator probe 200; not deployed.
- **Cloud tools (dry-run default, not executed remotely):** reference-data initializer (18 curated
  records, create-only/conflict-aborting) + cloud admin bootstrap; read-only `cloud:verify` probe
  → real outcome `permission-denied` (reachable; remote rules deny unauth read; remote indexes []).
- **App Check:** reCAPTCHA Enterprise prep; debug token development-only; enforcement off.
- **Verified:** lint ✓ typecheck ✓ unit **155/155** · targeted Firebase **21/21** (provisioning/
  onboarding/functions; attempt 1 warm-up flake, probe + retry green) · build ✓.
- **Not done (by design):** Blaze/billing, any deploy, bucket, rules/index deploy, remote writes,
  cloud accounts/emails, Analytics/hosting/RTDB/FCM integration, commits/pushes. Phase 6 not started.

## 4s. Implemented in Phase 5J.1 (trusted Next.js Spark backend, 2026-12-13)

See `docs/PHASE_05J1_REPORT.md` (incl. §8 Owner Cloud Activation Commands),
`docs/SPARK_BACKEND_ARCHITECTURE.md`, `docs/BACKEND_TRANSPORT_GUIDE.md`, `docs/CLOUD_ADMIN_SDK_SETUP.md`.

- **Shared-handler backend:** `/api/backend/<callable>` verifies ID tokens (Admin SDK,
  `checkRevoked=true`, project-pinned, emulator vars rejected in cloud) and invokes canonical
  handlers via `.run(CallableRequest)` — no duplicated logic; Blaze switch = one transport flag.
- **Explicit allowlist:** 75 storage-independent callables allowed; `createUploadIntent`/
  `finalizeAsset` storage-gated; synthetic guardian + 5 guardian/consent operations hard-denied
  (404) through the route in all modes. Route pre-checks staging membership + suspension in cloud.
- **Transport:** `callBackend()` for all six client services (emulator callables / Next API /
  future Functions); capabilities derive from transport; storage-dependent UI denied with Blaze copy.
- **Windows startup fix:** `dev:cloud` functions build via `cmd.exe /d /s /c` (Node `spawnSync
  npm.cmd EINVAL` root cause), detailed errors; other scripts audited (already shell-safe).
- **Verified:** lint ✓ typecheck ✓ unit **165/165** · full Firebase **104/104** (1436s) · CMS drive
  **13/13** after warm-up (initial 6/13 = Functions-emulator cold-load flake; `0xC0000409` recurred
  once, no data loss) · build ✓ · route probe 401/404/200 matrix incl. revoked token · `dev:cloud`
  health 200 with no emulator listeners · `dev:local` unaffected.
- **Pending owner:** ADC login (`NO_ADC_FOUND` verified), then dry-run → membership → reference
  init (18) → Super Admin bootstrap → `dev:cloud` sign-in. No remote writes/deploys/billing occurred.

## 4t. Implemented in Phase 5J.2 (Curriculum Explorer, 2026-12-13)

See `docs/PHASE_05J2_REPORT.md`. Owner-directed UX restructuring; no backend rewrite, no
cloud mutations, no Blaze/deploys/commits.

- **Navigation:** academic sidebar group = Educational Boards + Curriculum Explorer only;
  legacy class/stream/subject/curriculum/chapter/topic routes preserved; board rows
  deep-link `?board=`; editor/reviewer landing → explorer.
- **Explorer:** lazy/cached two-panel tree (Board→Class→Stream-if-configured→Subject→Chapter→
  Topic) over existing collections; subject node = (curriculum, subjectId); contextual
  inline CRUD + reorder-via-trusted-updates + archive guards; paste-bulk and structured CSV
  import (template/preview/dry-run/confirm, drafts only, no XLSX); EN+HI; keyboard tree nav;
  URL-persisted selection; read-only roles see no forms. Contributors unchanged (no
  `admin.access`; chapter/topic writes remain `content.write`-only server-side).
- **Backend (backward-compatible):** optional server-validated chapter `subjectId` on
  create/update/import rows; structure-import dry-runs now validate parents/subjects/
  duplicates. No new callables, rules or indexes.
- **Environment truthfulness:** badge + overview notice derive from verified mode/transport
  (`Dev · Emulator` / `Cloud Dev · Firebase Spark` / `Cloud · Firebase Functions`);
  root cause was stale hardcoded copy. `dev:cloud` binds `127.0.0.1` only (verified).
- **Verified:** lint ✓ typecheck ✓ unit **176/176** · targeted Firebase **20/20**
  (curriculum+cms integration) · build ✓ · browser drive **19/19**
  (`scripts/explorer-check.mjs`, emulator synthetic fixtures; screenshots
  `docs/screenshots/phase5j2/`).

## 4u. Implemented in Phase 5J.3 (accordion redesign + persistence fix, 2026-12-14)

See `docs/PHASE_05J3_REPORT.md`. Owner-directed redesign of the 5J.2 explorer; read-only
cloud investigation; no cloud writes/deploys/commits.

- **Root cause (verified live, read-only ADC):** owner-created classes persisted fine, but
  branch reads (`where + orderBy` on different fields) failed on Spark with
  `FAILED_PRECONDITION` (no composite indexes deployed); emulator never enforces this and
  the 5J.2 loader swallowed the error. Fixed in code: equality-only queries + bounded
  in-memory sort + offset-cursor pagination across curriculum/cms/admin list handlers;
  explorer drains cursor pages and shows per-branch errors with Retry.
- **Redesign:** full-width accordion replacing the two panels; inline essential-only forms
  under parent rows (Advanced collapsed); manual-only structure — class number pick (no
  stream controls), explicit **+ Add stream** only on Classes 11–12, subject-by-name with
  catalogue reuse offer; overflow menus for edit/bulk/CSV/move/archive. Creation reveals,
  highlights and scrolls to the new row; expansion persists (localStorage + URL); failures
  preserve input with plain-language errors.
- **Backend:** transactional `addSubjectToCurriculum` + `associateStreamToClass`
  (find-or-create with dedupe, read-phase/write-phase transactions, audited;
  allowlist 75→77). Nullable-cursor schema hardening for callable transport
  (`undefined`→`null` serialization defect found via browser probe).
- **Verified:** lint ✓ typecheck ✓ unit **177/177** · Firebase targeted **25/25**
  (curriculum 15/15 incl. 5 new tests; CMS 10/10) · build ✓ · browser drive **21/21**
  (`scripts/explorer-check.mjs`; `docs/screenshots/phase5j3/`). Cloud read-only probes:
  `cbse_g1`/`mp-state-board_g6`/`mp-state-board_g4` intact; equality-only shapes succeed
  live, old shapes still reproduce the index failure.

## 4v. Implemented in Phase 5J.4 (unified admin UX, 2026-12-15)

Owner-directed admin simplification; emulator-only, no cloud writes/deploys/commits.
See `docs/PHASE_05J4_REPORT.md` (split-run browser evidence recorded honestly there).

- **Navigation:** WORKSPACE/MANAGEMENT/TOOLS groups; legacy CMS routes preserved as
  Content Studio / Question Bank / Review & Publish presets; `src/components/admin/admin-ui.tsx`.
- **Content Studio:** `ContentForm` directly in the create panel (no nested manager),
  edit hydration, preset context, block editor + preview, unsaved protection, Spark
  upload gating; shared library filters/pagination/breadcrumb/author.
- **Question Bank:** questions/sets tabs, duplicate drafts, add-to-set, ordered sets.
  **Review & Publish:** unified sections + publish preflight + history.
- **Contributors:** structured scope picker (no free-text). **Users & Access:** new
  Super-Admin tester callables (`list/grant/revokeCloudTester`, `admin.bootstrap`,
  `adultConfirmed` literal, audited; allowlist →80). Overview gained coverage counts
  (bounded `topicsWithoutContent`); Import & Export workspace with structure CSV export.
- **Verified:** lint/typecheck ✓ · unit **177/177** · Firebase targeted **35/35** · build ✓ ·
  browser: explorer 21/21 + j4 surfaces across split runs (targeted 12/12).

## 4w. Implemented in Phase 5J.5 (simplified auth/onboarding, 2026-12-15)

Owner-directed after `docs/AUTH_AND_ONBOARDING_AUDIT.md`. Emulator-only; no cloud
writes/deploys/billing/commits. See `docs/PHASE_05J5_REPORT.md`,
`docs/SIMPLIFIED_AUTH_ARCHITECTURE.md`.

- **Register/login:** single adult-confirmation checkbox (server-recorded
  `adultConfirmed` + `eligibility` at provisioning); eligibility cards,
  confirm-password and register remember-me removed; login gate removed;
  verification-send failures surfaced via `verificationSent`.
- **Auto-provisioning:** intent-gated (session hints only), server-idempotent,
  type-locked, claim-converging on stored role, contributor-purpose excluded;
  cloud non-members keep the awaiting-approval state.
- **Onboarding:** `getOnboardingCatalogue` (bounded boards/gradeConfigs/streams,
  allowlist →81); 2-step wizard (stream inline only when configured, no
  defaults), backend association validation with legacy fallback on empty
  catalogue, completion → `/dashboard`; profile options catalogue-derived.
- **Parents:** signup/account parent choices removed (deferred); consent
  records/state machine/rules/synthetic fixture untouched; existing parent
  accounts keep `/parent` routing. Future report-email assessed only
  (`docs/FUTURE_PARENT_EMAIL_REPORTING.md`).
- **Verified:** lint/typecheck ✓ · unit **180/180** · Firebase targeted **26/26**
  (provisioning/onboarding incl. catalogue/dashboard) · build ✓ · drives
  onboarding **7/7**, auth **15/15**, parent **10/10**.

## 4x. Implemented in Phase 6 (student learning system, 2026-12-15)

Owner-directed; Phase 5K folded in as regression scope. Emulator-only; no
cloud writes/deploys/billing/commits. See `docs/PHASE_06_REPORT.md`.

- **Backend (`functions/src/modules/learning/`):** 14 callables — subjects,
  chapters, topics, topic resources, resource detail (published-revision
  bodies, sanitized blocks, YouTube-only external ids, emulator-only signed
  asset URLs), dashboard summary, progress (opened/checkpoint/completed,
  transactional), bookmarks (idempotent), continue-learning, activity,
  capped study-session heartbeats. Every handler re-authorizes (backend
  gate, verified/active/provisioned, guardian consent, onboarding complete,
  full academic chain, published-revision status). Questions withheld until
  Phase 7; no answer keys served. Pure aggregation in `progress-model.ts`.
- **CMS fix (6K enabler):** a *published* revision may be superseded by a new
  draft revision (published doc untouched until publish supersedes it).
- **Frontend:** new `(student)` layout/nav; dashboard converted to real data
  (subjects with progress, continue-learning, recent activity, bookmarks,
  measured minutes only; fictional XP/coins/achievements removed);
  `/subjects`, `/subjects/[curriculumId]/[subjectId]`, `/learn/[contentId]`
  workspace (blocks, YouTube-nocookie, upload-video checkpoints, bookmark +
  explicit complete, prev/next, topic sidebar, visible-only study
  heartbeat), `/bookmarks`, `/activity`. EN+HI.
- **Verified:** lint/typecheck ✓ · unit **183/183** · learning integration
  **5/5** (real author→review→approve→publish→learn→revise→republish→
  unpublish lifecycle) · drives learning **15/15**, auth 15/15,
  onboarding 7/7, parent 10/10 · cms-check partial (approval ✓, studio
  step timeout — pre-existing cold-load flake, see test matrix).

## 4y. Phase 6.1 hosted Spark MVP release candidate (2026-12-15)

Owner-directed urgent hosted demo (client deadline 2026-12-17); no Blaze,
deploys, IAM/DNS changes, cloud writes, or commits. See
`docs/MVP_RELEASE_TRACKER.md` + deployment guide.

- **Runtime:** `scripts/hosted-server.mjs` fail-closed launcher (staging pin,
  emulator absence, explicit Admin credentials via secret file or env pair,
  built-handlers check, enforced staging flags) + `build:hosted`/
  `start:hosted`; `render.yaml` (free, Singapore, Node 24, health check);
  `GET /api/health`. Verified locally against the real project config
  (read-only): health/home/backend 200, unauthenticated 401, ~130 MB RSS.
- **Fixes:** production CSP YouTube frames; rate-limit XFF last-entry;
  ContributorGuard/ReviewQueue cold-load retries (cms-check now 13/13).
- **Read-only cloud inspection:** indexes `[]` verified via CLI; deployed
  rules export blocked (403) — owner Console comparison required (B1).
- **Verified:** lint/typecheck ✓ · unit 183/183 ✓ · build:hosted ✓ 183 pages.
  Hosted acceptance NOT TESTED (no deployment exists). Owner actions are
  sequenced in `MVP_SPARK_DEPLOYMENT_GUIDE.md` §9.

## 4z. Phase 6.1 hotfix — student dashboard layout (2026-12-16)

Hosted defect: authenticated `/en/dashboard` rendered inside the `(auth)` split-screen layout
(mascot panel + sign-in copy). Root cause: `dashboard`/`profile` pages were in the `(auth)` route
group. Fix: moved both into the existing `(student)` group (URLs, authz unchanged; no duplicates),
removed narrow wrappers/`AuthCardShell`, added Account + Logout to `StudentNav`, compact
`DevEnvironmentNotice` on student pages, replaced outdated `progressEmpty` copy (EN+HI), bordered
subjects empty state, and server-side grade filter in `loadEligibleCurricula`. Class 9 empty
subjects determined to be missing curriculum configuration (cloud reference set: Classes 6–8
curricula only) — owner must create Class 9 curriculum + subjects in Admin; nothing fabricated.
Verified: lint/typecheck ✓ · unit **187/187** · build ✓ · layout probe **13/13** (EN/HI, desktop/
mobile, login/register panels intact) · dashboard-check Grades 2+5 theme PASS (script then crashes
on a stale pre-Phase-6 profile step) · screenshots `docs/screenshots/phase6-1/`. See
`docs/PHASE_06_1_REPORT.md`. Pending owner commit + Render redeploy.

## 4z.1 Live review-queue hotfix (2026-12-17)

Root cause: `listReviewQueue` filtered out the caller's own submissions, hiding a Super Admin's
own submitted lesson from their queue (confirmed by live read-only inspection: 1 submitted
revision by the Super Admin account). Fix: queue returns own items flagged
`isOwnSubmission`/`actionable:false`; Review & Publish splits actionable vs own (read-only
monitoring, self-review note, no actions); error state shows Retry instead of empty; structured
query-failure logging. Self-review policy unchanged (proposed audited override awaits owner
approval). Verified: lint/typecheck ✓ · unit **187/187** · CMS integration **10/10** with new
queue assertions · focused browser probe **9/9** · build ✓. Full drive rerun again hit the
workstation cold-load flake at chapters (previously 13/13 warmed). See `PHASE_06_1_REPORT.md`.

## 4z.2 Phase 6.3A — professional admin UI redesign (2026-12-18)

Presentation-only SaaS redesign (AdminCN/shadcn patterns, original code, MIT sources consulted, no new dependencies): admin-scoped tokens (`.admin-shell`: primary `#694ACB`, canvas `#F8F5EE`, compact 6–8px radii), collapsible sidebar + mobile drawer + breadcrumb/account-dropdown header, reusable `AdminTable`/`RowActionsMenu`, compact Overview, Content Studio data table, segmented tabs, tabular Review queue (hotfix split preserved), Users/Audit tables, Explorer indentation guides, Contributor card tightening. Backend/auth/routes/APIs untouched. Verified: lint/typecheck ✓ · unit **187/187** · build ✓ · screenshots `docs/screenshots/phase6-3a/`. See `PHASE_06_3A_REPORT.md`.

## 4z.3 Phase 6.3B — complete platform UI/UX redesign (2026-12-18)

Consolidated presentation redesign across public, auth, student, and contributor surfaces on the 6.3A system (original code, no new dependencies): global brand-palette alignment + `.platform-shell` scope, compact centered auth layout, student sidebar app shell (mobile drawer, account menu), contributor pages moved to a dedicated `(contributor)` shell group (URLs unchanged), slimmer header/hero, theme-density dashboard grids, learning-workspace breadcrumb. Verified: lint/typecheck ✓ · unit **187/187** · `build:hosted` **183 pages** ✓ · screenshots `docs/screenshots/phase6-3b/`. See `PHASE_06_3B_REPORT.md` + `DESIGN_SYSTEM.md`.

### Phase 3 tests

- 30 new unit tests: theme presentation distinctness, English/Hindi message parity, synthetic
  preview-data integrity, and honest feature-status rules. Total root suite: 65 tests.

## 5. Tests

### Unit tests

`tests/themes/grade-theme.test.ts` — 35 tests covering all grade mappings, boundaries, theme ranges,
numeric strings, invalid inputs and type guards.

Phase 3 additions (30 tests):

- `tests/themes/presentation.test.ts` — palette/navigation/focus/achievement distinctness, contiguous
  grade ranges, hex swatches, leaderboard policy.
- `tests/i18n/messages.test.ts` — English/Hindi key, array-length and type-shape parity; no empty
  strings; real translation of visible copy.
- `tests/preview/preview-data.test.ts` — synthetic subject/leaderboard/mock-score integrity.
- `tests/config/features.test.ts` — only implemented frontend capabilities marked "available".

## 4b. Implemented in Phase 3.1 (refinement)

Owner-requested fixes after reviewing the Phase 3 screenshots; frontend-only, no Firebase changes.

- **Mobile overflow (measured, not masked):** a Playwright audit (`scripts/overflow-check.mjs`,
  `playwright-core` + system Chrome) found scrollWidth > viewport at 320px (header lockup),
  1024px (EN header actions), and on Classes 1 (622px: nowrap star row) and 6 (518px: sidebar
  nav min-content) dashboards below 768px. Fixed by wrapping the star row and preview navigation,
  adding `min-w-0`/`minmax(0, …)` to grid and flex tracks, compacting the small-screen logo
  (tagline hidden below `md`), and moving the desktop header to the `xl` breakpoint. Re-audit on
  the production build: **84/84 route × width (320/360/390/430/768/1024/1440) × locale checks pass**
  with `scrollWidth == clientWidth`. No `overflow-x: hidden` was added to the page.
- **Charts:** `LearningActivityChart` bars collapsed because percentage heights resolved against
  an auto-height parent; bars now sit in a definite-height flex track with a baseline and per-bar
  palette tones. Classes 1–3 replaced the minute bars with a pictorial My Week strip.
- **Dashboard whitespace:** reduced by the chart fix and tighter card composition in Classes 1,
  10–12 (see screenshots).
- **Class 10 stream label:** “Science stream preview” removed; the header shows the routed grade
  plus “Academic workspace”, with a note that stream selection applies to Classes 11–12 only.
- **Demo vs MVP subjects:** `SubjectSupportBadge` marks subjects as “First release subject”
  (CBSE Classes 6–8 Mathematics/Science only) or “Demo subject”, with an explanatory note per
  dashboard. All preview data remains synthetic.
- **Classes 1–3:** original illustrated subject scenes (`subject-scene.tsx`), star-based progress
  instead of percentages, larger CTAs, rainbow hero scenery, no rankings (unchanged policy).
- **Classes 4–6:** chapter cards replaced by `AdventureMap` — a winding SVG trail with scenery,
  four checkpoint buttons (done/current/upcoming, `aria-current="step"`), a legend, and a
  `<details>` text-list equivalent with the same states.
- **Classes 7–9:** top-three podium (presentational, `aria-hidden`, above the canonical table),
  visible XP-next-level text in `XpDisplay`, weekly-challenge day dots (3/5).
- **Classes 10–12:** mock chart fixed; compact study-calendar preview (20-day sample grid, study/
  practice-test legend, explicitly no official exam dates); weak-topic confidence bars; revision
  “Focus” tags.
- **Mascot:** redrawn full-body in `scripts/generate-brand-assets.mjs` (kurta, trousers, shoes;
  book-held, thumbs-up, both-arms-up and hand-on-chin poses). Same component API and asset paths.
- **Landing page:** hero illustration enriched (scenery SVG, subject chips, full-body mascot),
  repeated per-card preview badges removed while keeping honest status copy, accent-topped steps
  in “How it works”. Logo, palette and typography unchanged.
- **Screenshots:** `npm run screenshots` captured 13 production screenshots (homepage EN/HI,
  preview index, Classes 1/6/7/10 desktop + mobile, Class 6 HI mobile) in
  `docs/screenshots/phase3-refined/`, after fonts/hydration with reduced-motion emulation.

### Firebase emulator tests

`npm run test:firebase` — 4 files, 36 tests:

| File                                           | Tests | Focus                             |
| ---------------------------------------------- | ----- | --------------------------------- |
| `tests/firebase/firestore.rules.test.ts`       | 19    | Firestore allow/deny policies     |
| `tests/firebase/storage.rules.test.ts`         | 9     | Storage public/private policies   |
| `tests/firebase/functions.integration.test.ts` | 3     | Callable auth and secret exposure |
| `tests/firebase/emulator-guard.test.ts`        | 5     | Seed/reset environment safety     |

Rules tests seed their own synthetic data with security rules disabled and clear Firestore/Storage
between tests. They do not depend on `firebase:seed`.

Still planned: list-query rule filters, batch/transaction abuse, App Check enforcement, signed URLs,
upload validation, accessibility automation, component tests and Playwright journeys. These are not
implemented and must not be reported as passing.

## 6. Validation results

Run on 2026-12-10 (Phase 3) and 2026-12-11 (Phase 3.1 rows marked †) in the project workspace.

| Command                              | Result | Notes                                                                                                                                        |
| ------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                       | Passed | ESLint 10, no errors or warnings (Phase 3 re-run)                                                                                            |
| `npm run typecheck`                  | Passed | Root and Functions strict TypeScript                                                                                                         |
| `npm run test`                       | Passed | 5 files, 65 tests (35 Phase 1 + 30 Phase 3)                                                                                                  |
| `npm run test:firebase`              | Passed | 4 files, 36 tests against running emulators*                                                                                                 |
| `npm run functions:build`            | Passed | `functions/src` compiled to `functions/lib`                                                                                                  |
| `npm run build`                      | Passed | Localized `/en`, `/hi`, previews, `robots.txt`, `sitemap.xml`                                                                                |
| `npm run format:check`               | Passed | Prettier applied to Phase 3 sources and tests                                                                                                |
| `npm run test:overflow` †            | Passed | 84 checks (12 routes × 7 widths, EN+HI), 0 overflow, prod build                                                                              |
| `npm run screenshots` †              | Passed | 13 PNGs in `docs/screenshots/phase3-refined/`, all routes ok                                                                                 |
| `npm run test` †                     | Passed | 65 tests (unchanged count; i18n parity covers new keys)                                                                                      |
| Cloud-dev probe †                    | Passed | Auth/Firestore init ok; read permission-denied (expected)                                                                                    |
| Emulator probe †                     | Passed | Request succeeded against seeded emulator data                                                                                               |
| `npm run test` (4B.1) †              | Passed | 71 tests (65 + 6 mode-resolution)                                                                                                            |
| `npm run test:firebase:run` (4B.1) † | Passed | 37 tests (36 + 1 cloud-dev guard refusal)                                                                                                    |
| Prod `/en/dev/firebase` †            | 404    | Diagnostics route correctly unavailable in production                                                                                        |
| `npm run test` (4B.2) †              | Passed | 76 tests (71 + 5 auth error/policy)                                                                                                          |
| `npm run test:firebase:run` (4B.2) † | Passed | 44 tests (37 + 7 Auth Emulator integration)                                                                                                  |
| Browser auth drive †                 | Passed | 15/15 checks incl. Google popup + verification link                                                                                          |
| Cloud auth refusal †                 | Passed | Notice + refusal in cloud-dev; no account created                                                                                            |
| Auth overflow †                      | Passed | 21/21 route×width checks, 0 overflow                                                                                                         |
| `npm run test` (4B.3) †              | Passed | 83 tests (76 + 5 consent state-machine + 2 emulator-guard)                                                                                   |
| `npm run test:firebase:run` (4B.3) † | Passed | 60 tests (44 + 10 provisioning + 6 consent rules)                                                                                            |
| Browser parent drive †               | Passed | 9/9 checks incl. grant/withdraw + mobile/HI overflow 0                                                                                       |
| `npm run test` (4B.4) †              | Passed | 88 tests (83 + 5 onboarding config)                                                                                                          |
| `npm run test:firebase:run` (4B.4) † | Passed | 68 tests (60 + 8 onboarding integration)                                                                                                     |
| Browser onboarding drive †           | Passed | 4/4 checks incl. theme resolution + overflow 0 @320                                                                                          |
| `npm run test` (4B.5) †              | Passed | 89 tests (88 + 1 server theme/availability parity)                                                                                           |
| `npm run test:firebase:run` (4B.5) † | Passed | 74 tests (68 + 6 dashboard integration)                                                                                                      |
| Browser dashboard drive †            | Passed | 14/14 checks incl. 4 themes + withdrawal-on-refetch                                                                                          |
| `npm run test:firebase:run` (4B.6) † | Passed | 75 tests (74 + 1 self-create regression)                                                                                                     |
| Browser regression (4B.6) †          | Passed | auth 15/15 · parent 9/9 · onboarding 4/4 · dashboard 14/14 · cloud ✓                                                                         |
| `npm audit --omit=dev` †             | Passed | 0 vulnerabilities (root + Functions); dev-tree 14 documented                                                                                 |
| `npm run test` (5A) †                | Passed | 93 tests (89 + 4 permission-model)                                                                                                           |
| `npm run test:firebase:run` (5A) †   | Passed | 84 tests (75 + 9 admin integration)                                                                                                          |
| Browser admin drive †                | Passed | 8/8 checks incl. CLI bootstrap + live-refusal, student denial                                                                                |
| `npm run test:firebase:run` (5B) †   | Passed | 94 tests (84 + 10 curriculum integration/rules)                                                                                              |
| Browser curriculum drive †           | Passed | 7/7 checks incl. editor writes + 4 created records via UI                                                                                    |
| `npm run test` (5B.1B) †             | Passed | 10 files, 93 tests (unchanged suite)                                                                                                         |
| `npm run test:firebase` (5B.1B) †    | 92/94  | 2 timeout failures, 0 assertion failures; targeted reruns: curriculum 10/10, onboarding 7/8; port guard refuses while persistent suite is up |
| `npm run build` (5B.1B) †            | Passed | Next.js 16.5.1 production build, 95 static pages                                                                                             |
| `firebase:doctor` (5B.1B) †          | Passed | Clean start, disk/ports/build, invalid-export quarantine, snapshots                                                                          |
| `admin:doctor` (5B.1B) †             | Passed | READY after bootstrap; connectivity vs missing identity separated                                                                            |
| Emulator restart drill (5B.1B) †     | Passed | UID/role/claim/`users` doc + `boards/drill_board_5b1b` preserved                                                                             |
| Live-project & data-dir guards †     | Passed | Both refused with exit 1; no write, no export inside the repo                                                                                |
| Disposable test-suite conflict †     | Passed | Launcher and `test:firebase` reported occupied ports + PIDs                                                                                  |
| `npm run test` (5B.1C-E sprint) †    | Passed | 12 files, 114 tests (resolver matrix, nav filtering, loader guard)                                                                           |
| `npm run test:firebase` (5B.1E) †    | Passed | **94/94 twice consecutively** after hardening (warmer 44/44, bounded-retry helper); pre-hardening baseline 92/94 (KNOWN_ISSUES #38)          |
| Browser drives (5B.1E) †             | Passed | auth 15/15 · onboarding 4/4 · dashboard 14/14 · parent 9/9 · admin 8/8 · curriculum 7/7 · overflow 84/84 NO OVERFLOW                         |
| Persistence re-verification (5B.1E)† | Passed | Restart import: same UID/claim, board record preserved, client sign-in OK; Ctrl+C export NOT TESTED in automation                            |
| Development smoke test               | Passed | `/en`, `/hi`, previews, class 99 (404), robots/sitemap OK                                                                                    |
| Production smoke test                | Passed | `/` returned HTTP 200; `/dev/firebase` returned HTTP 404                                                                                     |
| Emulator seed/reset                  | Passed | Seed and reset both executed; re-seed after reset succeeded                                                                                  |

\* `npm run test:firebase` (`emulators:exec`) cannot start a second emulator set while emulators
are already running on ports 4000/5001/8080/9099/9199; the suite was therefore run with
`npm run test:firebase:run` against the running emulators with emulator host env vars set. All 36
tests passed. Phase 3 did not modify Firebase configuration, rules, functions or seed scripts.

## 7. Explicitly not implemented

- Deployment of rules/indexes/functions/hosting, Blaze billing, production domain, remote Git
  repository or push. (The owner's Spark project exists and cloud-dev can connect to it, but
  nothing is deployed to it; see §4c.)
- Production App Check provider, monitoring or enforcement.
- Authentication UI, registration, session flows, parental consent and onboarding.
- Final (owner-approved) brand identity: the Phase 3 palette, logo and mascot are provisional
  /preview assets pending owner review; shadcn/ui and Storybook were not adopted.
- Production curriculum content, video ingestion, notes, translations and CMS.
- Assessments, answer-key delivery, attempts, scoring and mistake notebook.
- XP, GyaniCoins, badges, levels, leaderboards and anti-farming business logic.
- Premium plans, rewards, entitlement issuance, Razorpay and payment webhooks.
- AI tutor, recommendations, study planner and safety controls.
- PWA, offline support, Flutter app, FCM, analytics and monitoring.
- Full Playwright E2E journeys, component tests and accessibility automation. (Phase 3.1 added
  `playwright-core` overflow/screenshot scripts only; they need a running server and system Chrome
  and are not part of `npm run validate` — see KNOWN_ISSUES #27.) Signed URLs also not implemented.
- CI/CD and automated dependency/secret scanning.

## 8. Phase 0–2 completion checklist

- [x] Project documentation exists.
- [x] `AGENTS.md` exists.
- [x] Next.js is initialized in the project root.
- [x] TypeScript strict mode is configured.
- [x] Tailwind CSS is configured and builds.
- [x] Initial `src/` project structure exists.
- [x] Grades, boards, languages and MVP scope are configuration-driven.
- [x] Grade-to-theme mapping works and is tested.
- [x] Environment templates exist with placeholders only.
- [x] Git is initialized for the project.
- [x] Development landing page renders.
- [x] Firebase client and Admin SDK foundations exist.
- [x] Emulator Suite configuration works for Auth, Firestore, Functions and Storage.
- [x] Deny-by-default Firestore and Storage rules exist.
- [x] Rules and callable functions are covered by emulator tests.
- [x] Minimal `healthCheck` and `getAuthenticatedContext` functions work.
- [x] Synthetic seed and guarded reset scripts work.
- [x] App Check foundation exists and is unenforced.
- [x] Lint, typecheck, unit tests, Firebase tests, Functions build, production build and formatting pass.
- [x] No live Firebase project, credentials, billing, deployment or remote push occurred.

## 9. Current blockers and risks

There is no blocker to the completed Phase 2 scope. Open items and risks:

- Legal and privacy review remains a launch blocker for real student data and parental consent.
- Rules and indexes are emulator-validated only; they have not been deployed or checked against live
  query plans.
- App Check is not enforced, so attestation is not part of the current security posture.
- Parent/teacher private Storage access and upload validation require future work.
- A future `firebase-tools` major version will require Java 25.

## 10. Next phase — Phase 4 (not started)

Phase 3 is complete. Phase 4 (authentication, parental consent and onboarding) has **not** been
started and requires explicit owner approval before any work begins. See
`docs/PHASE_03_REPORT.md` for the recommended gate decisions.
