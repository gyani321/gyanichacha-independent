# System Audit — Phase 5B.1A (2026-12-12)

**Status:** Read-only audit. No implementation, migration, deployment, billing, commit or push was
performed. The working tree was clean at audit start and remains unmodified except for documentation
added by this audit.

**Scope:** Current repository state, routes, authentication, callables, Firestore/Storage rules,
administrator permissions, environment separation, seed/reset/bootstrap scripts, tests, and the
observed Super Admin failure. Findings are evidence-based; where live state could not be observed,
the document says so instead of asserting a result.

See also:

- `docs/ROUTE_INVENTORY.md` — every route and its guard/status.
- `docs/INTERACTION_AUDIT.md` — every navigation path, button and message, classified.
- `docs/FIREBASE_ARCHITECTURE_REVIEW.md` — options A–D and recommendation.
- `docs/STABILIZATION_PLAN.md` — prioritized fixes and the persistent-emulator workflow.

## 1. Repository and environment snapshot

| Item                | Observed value                                                                 |
| ------------------- | ------------------------------------------------------------------------------ |
| Branch              | `main`                                                                         |
| Latest commit       | `ea5f5fb feat: Phase 5B curriculum structure management (emulator-only)`        |
| Working tree        | Clean (`git status --porcelain` empty)                                         |
| Remote              | Private GitHub `origin` configured; no push made by this audit                 |
| App version         | `package.json` says `0.1.0`; `CHANGELOG.md` latest is `0.10.0` (drift, see F-14) |
| Node / npm          | Node 24.x / npm 11.x (per docs and local runs)                                  |
| Firebase CLI        | Project-local `firebase-tools` 15.39.0                                          |
| Emulator project    | `demo-gyanichacha` only; cloud-dev is project-locked to `gyanichacha-913e9`     |
| Emulator data path  | **Does not exist.** `D:\GyaniChacha\emulator-data` was absent; no persisted export anywhere |
| Running services    | Ports 3001/4000/8080/9099/9199/5001 were closed; no emulator or dev server running |
| Disk                | C: ≈64.6 GB free; D: ≈36.5 GB free (check again before heavy work)             |
| Secrets             | `.env.local` exists and is Git-ignored; no cloud Admin credentials configured   |
| Functions build     | `functions/lib/` exists locally (Git-ignored; a fresh clone has none)           |

`firebase.json` contains only emulator host/port wiring (`auth`, `firestore`, `functions`,
`storage`, `ui`, `singleProjectMode`). It has **no** `--import` / `--export-on-exit` configuration;
Firebase does not read persistence paths from `firebase.json` — they are CLI flags. This is the root
of the state-loss problem analysed in §4.

## 2. What is actually implemented

### 2.1 Frontend

- Next.js 16 App Router with `[locale]` routing (`en`, `hi`), React Server Components by default,
  client components only for auth/forms/dashboards/admin.
- Public marketing site, four synthetic class-preview themes (`/preview`, `/preview/class/1…12`),
  auth pages (`/login`, `/register`, `/forgot-password`, `/verify-email`), account/provisioning,
  onboarding wizard, adult/guardian dashboards, profile settings, and an admin area.
- Role-aware UI is **not** implemented end-to-end: the post-login destination and the account page
  are role-agnostic (§4.3 and `INTERACTION_AUDIT.md`).

### 2.2 Authentication and identity

- Firebase Auth (email/password + Google) with email verification, password reset, remember-me,
  safe error mapping and an emulator-only synthetic path.
- `AuthProvider` exposes `initializing | unauthenticated | authenticated | verification-required |
  error`; protected pages render skeletons while initializing and redirect unauthenticated users.
- Firestore rules treat `users/{uid}` as the profile source; `requestAccountProvisioning` creates it
  server-side and **never overwrites an existing document**, so re-requesting a different account
  type cannot escalate a role.

### 2.3 Callables (emulator-guarded)

Implemented in `functions/src/index.ts`: account provisioning/guardian/consent/dashboard/onboarding,
personalized dashboard, curriculum reads/writes, admin context/overview/users/audit, plus health and
context probes. Every privileged callable re-checks:

1. authenticated caller and verified email,
2. active `users/{uid}` document,
3. stored role → permission (never a client-supplied role/claim),
4. emulator-only guard for synthetic features.

### 2.4 Roles and permissions

| Role          | `admin.access` | `admin.overview` | `users.read` | `audit.read` | `content.read` | `content.write` | `content.review` |
| ------------- | -------------- | ---------------- | ------------ | ------------ | -------------- | --------------- | ---------------- |
| `super-admin` | ✓              | ✓                | ✓            | ✓            | ✓              | ✓               | ✓                |
| `admin`       | ✓              | ✓                | ✓            | ✓            | ✓              | —               | —                |
| `editor`      | ✓              | —                | —            | —            | ✓              | ✓               | —                |
| `reviewer`    | ✓              | —                | —            | —            | ✓              | —               | ✓                |

The seeded administrator is `admin@example.test` with role **`admin`**, not `super-admin`. That is
deliberate in the seed, but it is a common source of "the admin area is read-only / broken" reports
(see §4.2). Only the bootstrap CLI can create a `super-admin`.

### 2.5 Data and rules

- Firestore rules are deny-by-default; public curriculum reads require `published` + `public`.
- Privileged writes go through Admin SDK callables; client create is denied for `users` and
  `studentProfiles`.
- Curriculum/admin reads in the UI use callables, not direct client reads.
- Rules still recognize only `role() == 'admin'` for administrator access. `super-admin`, `editor`
  and `reviewer` claims are **not** recognized by `isAdmin()`; `isReviewer()` exists but is unused.
  This is latent today (admin UI uses callables) but becomes a real gap if any future client read
  relies on rules (F-13).

## 3. Verification performed by this audit

| Check                                                              | Result                                                         |
| ------------------------------------------------------------------ | -------------------------------------------------------------- |
| `npm run lint`                                                     | Passed                                                         |
| `npm run typecheck`                                                | Passed (root + Functions)                                      |
| `npm run test`                                                     | Passed — 10 files, 93 tests                                    |
| `npm run test:firebase`                                            | **Not run** (heavy; no emulators running; last recorded 94/94) |
| `npm run build`                                                    | **Not run** (heavy; last recorded pass in Phase 5B report)     |
| Browser drives (`admin-check`, `curriculum-check`, etc.)           | **Not run** (requires dev server + emulators + Chrome)         |
| `npm run admin:bootstrap -- --email audit.probe@example.test …`    | Exit 1, "No emulator user…" (emulators stopped; no writes)     |
| Static source/route/config/doc inspection                          | Completed for all routes and protected surfaces below          |

The bootstrap probe intentionally used a non-existent synthetic address with emulators stopped. It
did not create or modify data. Its failure message is itself a finding (F-06): the script reports a
missing identity when the real cause may be "emulator not running".

## 4. Super Admin failure — root-cause analysis

### 4.1 Observed/confirmed chain

1. `docs/KNOWN_ISSUES.md` #5 states: "Emulator data is lost when the suite stops."
2. `firebase.json` has no import/export flags; `npm run firebase:emulators` starts with an empty
   in-memory suite every time.
3. `scripts/reset-emulator.ts` deletes **all** Auth users whose UID starts with `demo_` **or whose
   email ends with `@example.test`**, plus the seeded Firestore collections.
4. No `D:\GyaniChacha\emulator-data` (or any export) exists. There is no baseline to restore.
5. The bootstrap CLI looks up the Auth user by email and refuses when it is absent:
   `No emulator user with email … Register/seed that synthetic identity first.`
6. The browser drive (`scripts/admin-check.mjs`) creates its own `admin.drive.<stamp>@example.com`
   identity and verifies it through the Auth emulator. Those identities live only for that suite
   run; stopping the suite removes them.

**Primary conclusion:** after an emulator restart/reset, the super-admin identity and its
`users/{uid}` document are gone. The bootstrap command cannot recover a deleted identity; it can
only promote an existing, verified one. Re-registering the same email creates a **new UID**, so an
old browser session (which still holds the old UID) continues to be denied until the user signs out
and back in.

### 4.2 Secondary, equally plausible failure modes

| Mode                                   | Evidence                                                                                                   | Effect                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Seeded admin mistaken for super-admin  | `scripts/lib/seed-data.ts` seeds `admin@example.test` as role `admin`; `admin` lacks `content.write`        | Overview/users/audit work, but curriculum create/edit controls are absent/read-only |
| Stale browser session                  | Firebase Auth persistence survives emulator restart; custom claims/doc do not                              | Admin shell shows "access denied" with no sign-out in the panel        |
| Emulators not running                  | No ports listening; probe reproduced "No emulator user"                                                    | All callables fail; UI shows generic load errors                       |
| Functions not built                    | `functions/lib` is Git-ignored; `firebase:emulators` does not build it                                      | Callables are missing from the emulator (`not-found`) after a fresh clone/pull |
| Unverified newly registered identity   | Bootstrap explicitly refuses unverified emails                                                             | Bootstrap fails until the emulator verification link is applied        |

### 4.3 Why it looks like "Super Admin is broken" beyond the bootstrap

- Login always lands on `/account` (`login-form.tsx`), and the account page has **no admin link**.
  Administrators must know the `/admin` URL.
- For an `admin`/`editor`/`reviewer` account, `/account` still offers onboarding/dashboard (and
  `/parent` for parents) and shows the "adult learner" body; roles other than parent/student are
  displayed as a raw fallback badge.
- `/onboarding`, `/dashboard` and `/profile` map `permission-denied`/`forbidden` to
  "Guardian consent is required…", with links to `/parent` and `/account`, producing a loop for
  administrators.
- `AdminShell` redirects unauthenticated visitors to `/login` (not `/admin/login`) and its denied
  panel offers only "Open account" — no sign-out or account switch.

### 4.4 Minimal fix (proposed; not implemented in this phase)

1. Persist emulator data (see `STABILIZATION_PLAN.md`) so Auth identities, custom claims and
   `users` documents survive restarts.
2. Make the bootstrap preflight distinguish "emulators unreachable" from "verified identity
   missing"; print the exact recovery command and never suggest bulk account recreation.
3. Add a single role-aware home resolver used after login and by the account page; add an "Admin"
   link for admin roles and a sign-out/switch action on the denied panel.
4. Re-run bootstrap **once** against the persisted identity after a restart if the role/doc is
   missing; do not recreate accounts repeatedly.
5. Compile Functions before starting the emulator (`functions:build` precondition).

## 5. Findings register

Severity: **Critical** = data/security/authorization failure; **High** = core journey or server load
broken; **Medium** = confusing/incorrect behaviour with a workaround; **Low** = polish or
documentation drift.

| ID    | Severity | Area              | Finding                                                                                                   | Evidence |
| ----- | -------- | ----------------- | --------------------------------------------------------------------------------------------------------- | -------- |
| F-01  | High     | Admin overview    | Overview refetches continuously while mounted: `useAdminLoader` depends on a new inline `loader` function each render and always stores a new object. | `admin-views.tsx:18-40` |
| F-02  | High     | Emulator state    | Admin identities/roles/docs vanish on restart/reset; no persistence baseline exists.                      | `firebase.json`, KNOWN_ISSUES #5, no data dir, reset-emulator.ts |
| F-03  | High     | Journeys          | Post-login destination is always `/account`; no role-aware resolver; admins have no discoverable admin link. | `login-form.tsx:56,69`, `account-view.tsx`, `account-provisioning.tsx` |
| F-04  | Medium   | Admin roles       | Editor/reviewer can enter the shell but Overview/Users/Audit deny them; nav is not permission-filtered, so their landing page is an error. | `admin-shell.tsx` NAV_ITEMS, permissions.ts |
| F-05  | Medium   | Admin guard       | Unauthenticated admin visits go to `/login`; denied panel has no sign-out/switch, so a stale session is a dead end. | `admin-shell.tsx:66-69,126-134` |
| F-06  | Medium   | Bootstrap UX      | Missing identity and unreachable emulator produce the same "No emulator user" message; no preflight/doctor. | live probe; `bootstrap-admin.ts:52-57` |
| F-07  | Medium   | Dev setup         | `firebase:emulators` does not build Functions; `functions/lib` is Git-ignored, so a fresh clone has no callables. | `package.json`, `.gitignore`, EMULATOR_GUIDE §3 |
| F-08  | Medium   | Parent dashboard  | Non-permission load failure leaves `learners === null` forever; the error alert is only rendered in the success branch. | `parent-dashboard.tsx:69-97,130-159` |
| F-09  | Medium   | Copy              | Multiple public/account/FAQ strings claim accounts, onboarding or parent views do not exist/are coming. | `messages/en.json`, `messages/hi.json`, `config/features.ts` |
| F-10  | Low      | Role messaging    | Admin/teacher `forbidden` is rendered with guardian-consent copy and parent/account CTAs, creating loops. | `onboarding-wizard.tsx:125-133,205-206,264-283`; `personalized-dashboard.tsx:139-147`; `profile-settings.tsx:111-114,207-217` |
| F-11  | Low      | Verify page       | `status === "error"` with no user renders "redirecting" indefinitely.                                      | `verify-view.tsx:23-40` |
| F-12  | Low      | Accessibility     | Mobile menu sets initial focus and Escape but has no focus trap / background inerting.                     | `mobile-nav.tsx:21-38` |
| F-13  | Low      | Rules consistency | Rules only treat `admin` as administrator; `super-admin`/`editor`/`reviewer` claims are unrecognized; `isReviewer()` unused. | `firestore.rules:29-35` |
| F-14  | Low      | Documentation     | Version drift (`0.1.0` vs `0.10.0`), stale test counts in EMULATOR_GUIDE, ROADMAP Phase 5 still "Not started". | `package.json`, `CHANGELOG.md`, `EMULATOR_GUIDE.md` §7, `ROADMAP.md` |
| F-15  | Low      | Error states      | Admin overview/users/audit show a generic alert with no retry; only the personalized dashboard has explicit retry. | `admin-views.tsx` |
| F-16  | Info     | Configuration     | `.env.local` is demo-only and ignored; cloud-dev remains project-locked; no Admin credentials.            | `.env.local`, `dev-mode.mjs` |

## 6. Security and privacy assertions checked

- No client-supplied role, score, XP, coin or consent value is trusted; callables re-read the stored
  document.
- No assessment answer keys or Admin credentials are exposed to the client.
- `requestAccountProvisioning` cannot escalate an existing account; bootstrap is CLI-only,
  demo-project-only and requires a verified identity.
- Rules deny by default and deny client creation of `users`/`studentProfiles`; privileged writes are
  server-side.
- The public site and previews are synthetic and never read/write Firebase.
- No real student data, secrets or cloud resources were added by this audit.
- App Check is configured but unenforced; this remains a production-launch control, not a local
  blocker (KNOWN_ISSUES #23).

## 7. What this audit did not verify

- Live browser behaviour of every control (no dev server/emulator session was running).
- Emulator integration/rules suites and the production build in this session (not re-run).
- Cloud project state beyond configuration files (no credentials; nothing deployed).
- Any claim that an integration works outside the emulator (none is made).

## 8. Bottom line

The codebase is a coherent, emulator-first Phase 5B system with strong server-side authorization.
Its current instability is mostly **operational and journey-level**, not a security collapse: emulator
state loss destroys the super-admin identity, and role-agnostic navigation turns that into a
confusing loop. Persistent emulator data, a role-aware home resolver, permission-filtered admin
navigation, and a small set of interaction fixes will stabilize the system without advancing the
roadmap.
