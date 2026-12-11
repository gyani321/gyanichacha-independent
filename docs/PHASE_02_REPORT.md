# Phase 2 Report — Firebase Backend Foundation

**Date:** 2026-12-10
**Phase:** 2 — Firebase configuration, Emulator Suite and security rules
**Status:** Complete for the approved emulator-first scope. No live Firebase project, deployment,
billing or production credential exists.

---

## 1. Executive summary

Phase 2 delivered a working, emulator-first Firebase foundation:

- Firebase client and Admin SDK modules with explicit environment separation.
- Firebase Emulator Suite configuration for Auth, Firestore, Functions, Storage and the Emulator UI.
- Deny-by-default Firestore and Storage rules.
- A minimal Cloud Functions package with exactly two callable functions: `healthCheck` and
  `getAuthenticatedContext`.
- Deterministic, guarded seed and reset scripts with synthetic data.
- 36 emulator-backed tests (rules, callable functions and script safety) plus the existing 35 unit
  tests.
- Optional App Check foundation, disabled by default and unenforced.
- A development-only `/dev/firebase` diagnostics route that returns 404 in a production build.

Nothing was deployed. No cloud project, database, bucket, function, App Check provider or billing
account was created.

## 2. Scope authorized and boundaries respected

Authorized scope:

- Firebase client/Admin SDK foundations.
- Emulator Suite only.
- Firestore and Storage rules with tests.
- Cloud Functions foundation with two minimal functions.
- App Check foundation.
- Seed/reset scripts, minimal services, security tests and documentation.

Explicitly **not** done, as required:

- No live Firebase project and no `firebase deploy`.
- No Blaze plan, billing account or paid API.
- No production credentials or service-account JSON committed.
- No remote Git repository, push or history rewrite.
- No real student data.
- No branding, authentication UI, CMS, curriculum production content, assessments, gamification
  business logic, payments, AI or mobile work.
- No future business callables such as `submitQuiz`, `awardXP`, `redeemReward`, `verifyPayment` or
  `generateAIResponse`.

## 3. Environment and versions

| Item                    | Value                                |
| ----------------------- | ------------------------------------ |
| OS                      | Windows 11 Home Single Language      |
| Node.js                 | 24.15.0                              |
| npm                     | 11.12.1                              |
| Java                    | 22.0.1                               |
| Firebase CLI (local)    | `firebase-tools` 15.39.0             |
| Firebase CLI (global)   | 14.7.0 (not used by project scripts) |
| Functions runtime       | `nodejs24`                           |
| Demo project ID         | `demo-gyanichacha`                   |
| Live Firebase resources | None                                 |

`firebase-tools` warns that version 16 will require Java 25 or newer. Java 22 started every emulator
used here. This is recorded as a future maintenance item, not a current blocker.

## 4. Dependencies installed

Root runtime:

| Package          | Version | Role                     |
| ---------------- | ------- | ------------------------ |
| `firebase`       | 13.5.0  | Browser client SDK       |
| `firebase-admin` | 14.6.0  | Server-only Admin SDK    |
| `zod`            | 4.6.7   | Runtime input validation |
| `server-only`    | 0.0.1   | Server boundary marker   |

Root development:

| Package                        | Version | Role                       |
| ------------------------------ | ------- | -------------------------- |
| `firebase-tools`               | 15.39.0 | Emulator and CLI workflows |
| `@firebase/rules-unit-testing` | 6.0.0   | Rules tests                |
| `tsx`                          | 4.23.15 | Seed/reset script runner   |
| `cross-env`                    | 10.1.0  | Cross-platform env vars    |

Functions package:

| Package              | Version |
| -------------------- | ------- |
| `firebase-functions` | 7.4.0   |
| `firebase-admin`     | 14.6.0  |
| `zod`                | 4.6.7   |
| `typescript`         | 5.x     |

`npm audit --omit=dev` reported 0 vulnerabilities at install time. This is not an ongoing automated
scan.

## 5. Firebase and emulator configuration

`firebase.json` defines:

| Service        | Host        | Port |
| -------------- | ----------- | ---- |
| Authentication | `127.0.0.1` | 9099 |
| Firestore      | `127.0.0.1` | 8080 |
| Functions      | `127.0.0.1` | 5001 |
| Storage        | `127.0.0.1` | 9199 |
| Emulator UI    | `127.0.0.1` | 4000 |

Single-project mode is enabled. `.firebaserc` points at `demo-gyanichacha`. The Functions source is
`functions/`, built to `functions/lib/index.js`, with a predeploy build step. Emulator data is in
memory; no import/export persistence is configured.

Observed startup: all five ports listened, Functions loaded `getAuthenticatedContext` and
`healthCheck`, and the Emulator UI was available at `http://127.0.0.1:4000`.

## 6. Environment and configuration layer

Files:

- `.env.example` — committed template with empty placeholders and documented variables.
- `.env.emulator.example` — committed synthetic emulator values.
- `.env.local` — local only, git-ignored, synthetic emulator values.
- `src/lib/firebase/emulators.ts` — ports, demo project ID and safety checks.
- `src/lib/firebase/config.ts` — typed, lazy environment resolution.

Behaviour:

- Emulator mode requires `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, the demo project ID
  `demo-gyanichacha`, development app environment and loopback hosts.
- Emulator mode is rejected when `NEXT_PUBLIC_APP_ENV=production`.
- Production/staging mode requires all six core client values and a non-demo project; missing values
  throw a clear configuration error only when Firebase is first used.
- Public `NEXT_PUBLIC_*` variables are limited to client configuration. Admin credentials, AI keys and
  payment secrets must never use that prefix.

The landing page and `next build` remain independent of a live Firebase connection because client
initialization is lazy and browser-only.

## 7. Client and Admin SDK implementation

Client (`src/lib/firebase/client.ts`):

- Browser-only; server usage throws a clear error.
- Initializes one Firebase app, guarded against duplicate hot-reload initialization.
- Connects Auth, Firestore, Storage and Functions to the emulators in emulator mode.
- Exposes `getFirebaseApp`, `getFirebaseAuth`, `getFirebaseFirestore`, `getFirebaseStorage` and
  `getFirebaseFunctions`.
- Does not initialize Analytics or behavioural tracking.

Admin (`src/lib/firebase/admin.ts` and `admin-core.ts`):

- `admin.ts` imports `server-only` and re-exports the implementation, so a Client Component import
  fails the build.
- Trusted `tsx` scripts import `admin-core.ts` because plain Node cannot load the `server-only`
  package.
- Emulator mode sets the Firestore, Auth and Storage emulator hosts and needs no service account.
- Production mode uses Application Default Credentials by default, with optional explicit
  client-email/private-key credentials. Partial explicit credentials are rejected.
- The demo project ID is rejected outside emulator mode.
- The Admin SDK bypasses security rules; this is documented as a server-code obligation, not a
  convenience.

## 8. Firestore security rules

`firestore.rules` is deny-by-default with an explicit policy per collection:

- Published + public curriculum is readable by anyone; drafts are admin-only; all curriculum writes
  are denied.
- `users` and `studentProfiles` allow self-read and tightly limited self-update. Role, status, XP,
  coins, level, streak and relationships are not client-writable.
- `parentLinks` are admin/server-managed. A parent cannot create a link and then read a child.
- `consents`, assessment attempts, progress, ledgers, badges, leaderboards, rewards, subscriptions,
  entitlements, audit logs and payments are not client-writable.
- `questionKeys` are unreadable and unwritable by every client, including administrators.
- `platformSettings` are publicly readable only when `isPublic == true`, and writable by admins in the
  current rules.
- Every unlisted collection is denied.

Rules are tested against the emulator, not deployed. Details and per-collection tables are in
[FIREBASE_SECURITY_RULES.md](FIREBASE_SECURITY_RULES.md).

## 9. Storage security rules

`storage.rules` is deny-by-default:

- `public/curriculum/**` is publicly readable and never client-writable.
- `private/drafts/**` is admin-readable and never client-writable.
- `private/premium/**` is denied to every client; premium delivery requires server authorization.
- `private/students/{studentId}/**` is readable only by the owning student or an admin, and never
  client-writable.
- All other paths are denied.

Storage rules cannot read Firestore, so parent/teacher access to a student's private files requires a
future server-generated signed URL. No upload flow, quarantine path, content-type/size validation or
malware scanning exists because uploads are denied.

## 10. Cloud Functions foundation

`functions/` is a separate npm package with its own strict TypeScript configuration and CommonJS
output.

Implemented callables:

| Function                  | Auth required | Behaviour                                                                                 |
| ------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| `healthCheck`             | No            | Returns status, service name, version, environment and emulator flag. Exposes no secrets. |
| `getAuthenticatedContext` | Yes           | Returns only UID, validated role, email-verified flag and auth time.                      |

Foundation utilities:

- Runtime/environment helpers with a production/emulator safety assertion.
- `HttpsError` helpers that never leak internal details.
- PII-redacting structured logging.
- Zod input parsing with safe field paths and messages.
- Authentication and role middleware. Role checks are explicitly documented as insufficient without
  ownership/relationship checks.

Not implemented: scoring, XP, coins, rewards, payments, AI, notifications, content publication,
scheduled jobs, Firestore triggers or any business workflow.

## 11. Seed and reset tooling

`scripts/lib/emulator-guard.ts` refuses to run unless:

- `NODE_ENV` is not `production`.
- `NEXT_PUBLIC_APP_ENV` is not `production`.
- `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` is exactly `true`.
- The project is exactly `demo-gyanichacha`.
- Firestore, Auth and Storage emulator hosts are configured and loopback-only.

`scripts/seed-emulator.ts`:

- Creates or updates six synthetic Auth users with server-set custom claims:
  `demo_admin_001`, `demo_student_001`, `demo_student_002`, `demo_parent_001`, `demo_parent_002` and
  `demo_teacher_001`.
- All use the synthetic password `DemoPass123!` and `@example.test` emails.
- Writes 71 deterministic Firestore documents across 21 collections, including CBSE Classes 6–8
  Mathematics/Science samples, a private draft, a question key, relationships, consent, entitlement,
  ledgers, leaderboard, reward catalogue and settings.
- Is idempotent: fixed IDs are overwritten on each run.

`scripts/reset-emulator.ts` recursively deletes the seeded collections and demo Auth users. It does
not delete Storage objects, and it says so. Both scripts were executed successfully: reset cleared 21
collections and removed the demo Auth users; the following seed recreated all data.

All seeded content is fictional, development-only and not curriculum-verified. It must not be
presented as real educational material or imported into production.

## 12. App Check foundation and diagnostics

- `src/lib/firebase/app-check.ts` prepares an optional reCAPTCHA Enterprise provider.
- It is a no-op on the server, in emulator mode, or when no site key is configured.
- App Check is **not enforced** anywhere in Phase 2.
- A debug token may only be enabled outside production.
- App Check does not replace authentication, authorization, rules or server validation.

`/dev/firebase` is a development-only diagnostics page. It lists configuration presence and emulator
endpoints, never credentials or student data, and does not claim a verified connection. A production
build returns 404 for the route; this was exercised on a production server.

## 13. Test coverage and results

### Unit tests

`npm run test` — 1 file, **35 tests passed**. These are the Phase 1 grade-to-theme tests. Firebase
tests are excluded from the default suite so `npm run test` remains emulator-free.

### Firebase emulator tests

`npm run test:firebase` — 4 files, **36 tests passed**:

| File                                           | Tests | Focus                             |
| ---------------------------------------------- | ----- | --------------------------------- |
| `tests/firebase/firestore.rules.test.ts`       | 19    | Firestore allow/deny policies     |
| `tests/firebase/storage.rules.test.ts`         | 9     | Storage public/private policies   |
| `tests/firebase/functions.integration.test.ts` | 3     | Callable auth and secret exposure |
| `tests/firebase/emulator-guard.test.ts`        | 5     | Seed/reset environment safety     |

Coverage includes anonymous and authenticated reads, draft denial, cross-student denial, parent and
teacher relationship checks, role escalation, forged XP/coins, entitlements, leaderboards, answer-key
denial, admin operations, Storage paths, unauthenticated function calls and unsafe script
environments.

### Manual checks

- Emulator suite start: all ports listening, Functions loaded, UI reachable.
- Seed: 6 Auth users and 71 documents created.
- Reset: 21 collections cleared, demo Auth users removed.
- Re-seed after reset: successful.
- Development server: `/` HTTP 200 and `/dev/firebase` HTTP 200.
- Production server: `/` HTTP 200 and `/dev/firebase` HTTP 404.

## 14. Validation results

| Command                   | Result | Observed                                                             |
| ------------------------- | ------ | -------------------------------------------------------------------- |
| `npm run lint`            | Passed | ESLint 10, no errors or warnings                                     |
| `npm run typecheck`       | Passed | Root and Functions strict TypeScript                                 |
| `npm run test`            | Passed | 1 file, 35 tests                                                     |
| `npm run test:firebase`   | Passed | 4 files, 36 tests                                                    |
| `npm run functions:build` | Passed | TypeScript compiled to `functions/lib`                               |
| `npm run build`           | Passed | Next.js 16.5.1 production build; `/`, `/_not-found`, `/dev/firebase` |
| `npm run format:check`    | Passed | Prettier check after formatting                                      |

The production build includes `/dev/firebase` as a static route but the page calls `notFound()` in a
production runtime, and the production server returned HTTP 404 as intended.

## 15. Limitations, deferred work and next phase

Limitations:

- No live Firebase project, deployment, App Check enforcement or production credentials.
- Rules and indexes are emulator-validated only.
- Emulator data is in memory and is lost when the suite stops.
- Storage objects are not deleted by the reset script.
- Parent/teacher private-file access needs future signed URLs.
- Upload validation and malware scanning do not exist because uploads are denied.
- Only callable-function behaviour is tested; no future business logic exists.
- Dependency auditing and secret scanning are manual.
- Java 25 will be required by a future `firebase-tools` major version.

Deferred to later phases:

- Live project creation, billing, deployment, domain and monitoring.
- Authentication flows, onboarding and parental consent UI.
- Content CMS, production curriculum and assessment engine.
- XP/coin/reward business rules, payments and entitlements issuance.
- AI tutor, notifications, analytics and mobile.
- App Check monitoring and enforcement.

Phase 3 (brand identity, design tokens and four UI systems) has **not** been started. It requires
explicit owner approval.
