# Handover — GyaniChacha

**Last updated:** 2026-12-12 (Phase 5B.1B persistence and admin recovery complete)
**Current phase:** Phase 5B — curriculum structure management **complete**
(`docs/PHASE_05B_REPORT.md`, `docs/CURRICULUM_ARCHITECTURE.md`). Emulator-only; boards,
grade configs, streams, subjects, curricula manageable by super-admin/editor. No
chapters/topics/content yet. Do not start Phase 5C.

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
  build ✓.
- **Open:** F-15 and role-aware routing/interaction findings are still open. Automated Windows
  console `Ctrl+C` delivery is unreliable; take `firebase:backup` snapshots at milestones.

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

Owner decisions: (a) Phase 5C scope (chapters/topics/resources); (b) commit/push 5A+5B and 5B.1B
changes (owner handles git; tree currently uncommitted); (c) approve the next stabilization batch
(role-aware routing, F-15 retry states) before any new feature; (d) cloud path per
`docs/CLOUD_DEPLOYMENT_PLAN.md`; (e) real guardian-verification + legal review before any
minor onboarding; (f) session-revocation/cache/deletion design. Do not start 5C without approval.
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
