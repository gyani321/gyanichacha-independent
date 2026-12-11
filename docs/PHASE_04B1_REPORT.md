# Phase 4B.1 Report — Live Firebase Integration Preparation

**Date:** 2026-12-11
**Status:** Complete. Nothing deployed; no Phase 4 (auth UI) work started.

## 1. Executive summary

Prepared explicit, safe access to the owner's existing live Firebase project
`gyanichacha-913e9` (Spark) from local development, while keeping the emulator
(`demo-gyanichacha`) as the default. Cloud-dev mode initializes Auth + Firestore only;
Storage/Functions are deferred, Analytics is never initialized, and no rules, indexes,
functions or hosting were deployed. All previous frontend work (Phases 3/3.1) is preserved.

## 2. Cloud configuration retrieval (read-only)

- `npx firebase apps:sdkconfig WEB 1:976320644909:web:baa10374184c15165cb5a4 --project gyanichacha-913e9`
  returned the web config (apiKey, authDomain `gyanichacha-913e9.firebaseapp.com`, projectId,
  storageBucket name, messagingSenderId `976320644909`, appId, measurementId `G-KPZP3CJ7PN`).
  Values were written only to git-ignored `.env.cloud.local` (verified with `git check-ignore`);
  `.env.cloud.example` is the committed placeholder template.
- `npx firebase firestore:databases:list` → `(default)` database, STANDARD / FIRESTORE_NATIVE.
- CLI account confirmed: `gyanichachatech@gmail.com`. No cloud resources were created.

## 3. Environment modes

| Mode                 | Selector                                                                    | Project                  | Command             |
| -------------------- | --------------------------------------------------------------------------- | ------------------------ | ------------------- |
| Emulator (default)   | `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`                                   | `demo-gyanichacha`       | `npm run dev:local` |
| Cloud-dev            | `NEXT_PUBLIC_FIREBASE_CLOUD_DEV=true`, emulators off, `APP_ENV=development` | `gyanichacha-913e9` only | `npm run dev:cloud` |
| Cloud (staging/prod) | neither flag, `APP_ENV=staging/production`                                  | any non-demo             | (future deployment) |

- Both dev commands serve port 3001 via cross-platform `scripts/dev-mode.mjs` (Node spawn; no
  shell-specific env syntax). They must never run simultaneously; the launcher clears
  `.next/dev` at startup because client chunks inline `NEXT_PUBLIC_*` per mode, and Next itself
  refuses a second dev server in the same directory.
- Conflicting flags, foreign cloud-dev projects, production app-env in cloud-dev, and flag-less
  development all throw `FirebaseConfigurationError` — there is no silent fallback, and emulator
  (demo/synthetic) credentials can never target the live project.
- Seed/reset remain emulator-only: the existing demo+loopback guard plus an explicit cloud-dev
  refusal (new test). There is no cloud seed/reset path.

## 4. Spark compatibility and deferred services

- Cloud-dev initializes the app, Auth and Firestore. A Storage bucket is **not** required.
- `getFirebaseStorage()` / `getFirebaseFunctions()` throw a clear deferred-service error in
  cloud-dev (lazy accessors, so startup is unaffected). Live Functions would require Blaze.
- `measurementId` is preserved in config; `firebase/analytics` is never imported or initialized.
  Collection awaits a privacy review + age-appropriate controls.
- App Check remains a no-op without a site key (none configured in cloud-dev).

## 5. Security preparation

- `firestore.rules` and `firestore.indexes.json` were inspected only: deny-by-default, public
  curriculum readable only when published+public (query filters must match), privileged writes
  server-side, `questionKeys` never client-accessible. No rules were changed or deployed.
- The live probe's permission-denied response is the expected deny-by-default outcome before
  any rules deployment — explicitly not treated as a connectivity failure.
- No service-account key was requested. Firebase CLI login does **not** provide Admin SDK
  credentials; future server access needs ADC or a secret manager (see §7).

## 6. Diagnostics

`/[locale]/dev/firebase` (development-only, verified 404 on the production build) now shows
active mode, app env, emulator/cloud-dev status, project, endpoint kind, config-key presence
(values never shown), analytics status, and a browser probe reporting separately: Auth init,
Firestore init, Storage/Functions availability, and one content-hidden rules-shaped read
(`curricula`, `status=published`, `visibility=public`, limit 1).

Verified live results (2026-12-11):

- **Cloud-dev:** Auth/Firestore init ok; Storage/Functions deferred messages; read →
  permission-denied (reachable before rules deployment). Screenshot:
  `docs/screenshots/phase4b1/diagnostics-cloud-dev.png`.
- **Emulator:** probe request succeeded against seeded data. Screenshot:
  `docs/screenshots/phase4b1/diagnostics-emulator.png`.

Bug found and fixed during verification: dynamic `process.env[key]` reads defeated Turbopack
client inlining (empty browser config in cloud-dev). Config now uses static accesses via
`getFirebaseEnvRecord()` in browser paths.

## 7. Validation results (2026-12-11)

| Check                               | Result                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------- |
| `npm run lint`                      | Passed                                                                      |
| `npm run typecheck`                 | Passed (root + Functions)                                                   |
| `npm run test`                      | Passed — 71 tests (65 prior + 6 new mode tests)                             |
| `npm run test:firebase:run`         | Passed — 37 tests (36 prior + 1 cloud-dev guard refusal), running emulators |
| `npm run build`                     | Passed                                                                      |
| Prod `/en/dev/firebase`             | 404 (as required); `/en` 200                                                |
| Cloud-dev diagnostics probe         | Init ok; permission-denied (expected)                                       |
| Emulator diagnostics probe          | Request succeeded                                                           |
| `git check-ignore .env.cloud.local` | Ignored (`.env*` rule)                                                      |

## 8. Competitive-examination expansion (documented only)

Recorded in `docs/DATABASE_SCHEMA.md` §8 and `docs/ROADMAP.md`: JEE Main/Advanced, NEET UG,
foundation courses, Class 11–12 and dropper batches, PYQs, daily practice problems,
full-length mocks, exam-specific marking schemes, performance analytics, and a future Mission
Achievers theme — modeled as programs/courses/batches separate from school grade/board.
No courses, batches, fifth theme, or assessment logic were implemented. School MVP unchanged.

## 9. Blockers and required owner actions

1. **Deploy decision:** approve reviewing/deploying `firestore.rules` + indexes to
   `gyanichacha-913e9` (until then cloud reads are permission-denied by design).
2. **Admin credentials:** provide ADC (service account via Google Cloud console/workload
   identity) or a secret manager when server features need Admin SDK. Do not commit keys.
3. **Auth providers + consent method** for Phase 4 (not started here).
4. **App Check** provider choice; **Storage/Functions** require a Blaze decision when needed.
5. **Analytics:** privacy review before any collection is enabled.

## 10. How to run

```bash
npm run dev:local     # emulator mode, http://localhost:3001 (default, safe)
npm run dev:cloud     # cloud-dev mode, http://localhost:3001 (stop dev:local first)
npm run firebase:emulators   # Emulator UI http://localhost:4000
node scripts/probe-check.mjs http://localhost:3001   # diagnostics probe summary
```
