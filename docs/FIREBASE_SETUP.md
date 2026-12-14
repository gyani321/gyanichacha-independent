# Firebase Setup

**Status:** Phase 2 foundation implemented; Phase 4B.1 (2026-12-11) connected an explicit
cloud-dev mode to the owner's existing live **Spark** project `gyanichacha-913e9` (web app
“GyaniChacha Web”, default Firestore database exists). Development remains emulator-first by
default. **Nothing is deployed**: no rules/indexes/functions/hosting have been pushed, no Blaze
billing is enabled, Cloud Storage/Functions are deferred, and Analytics is not initialized.
See `docs/PHASE_04B1_REPORT.md`.

## 1. Installed versions

| Package / tool                 | Version    | Scope                       |
| ------------------------------ | ---------- | --------------------------- |
| `firebase`                     | 13.5.0     | Web client SDK              |
| `firebase-admin`               | 14.6.0     | Server-only Admin SDK       |
| `firebase-functions`           | 7.4.0      | Functions package           |
| `firebase-tools`               | 15.39.0    | Project-local CLI           |
| `@firebase/rules-unit-testing` | 6.0.0      | Emulator rules tests        |
| `zod`                          | 4.6.7      | Runtime validation          |
| `server-only`                  | 0.0.1      | Server boundary marker      |
| `tsx`                          | 4.23.15    | Seed/reset script runner    |
| `cross-env`                    | 10.1.0     | Cross-platform env vars     |
| Firebase Functions runtime     | Node.js 24 | Declared in `firebase.json` |

The global Firebase CLI on the development machine is 14.7.0, but project scripts use the local
15.39.0 binary through npm. Node.js is 24.15.0 and Java is 22.0.1. Current `firebase-tools` warns that
version 16 will require Java 25; Java 22 works for the emulators used here.

## 2. Repository layout

```text
firebase.json                 Emulator ports, rules, indexes, Functions source
.firebaserc                   Default project: demo-gyanichacha
firestore.rules               Deny-by-default Firestore rules
firestore.indexes.json        Query-driven composite indexes
storage.rules                 Deny-by-default Storage rules

src/lib/firebase/
  client.ts                   Browser-only modular SDK initialization
  admin.ts                    `server-only` Admin SDK entry point
  admin-core.ts               Admin implementation for trusted scripts
  config.ts                   Typed, validated environment resolution
  emulators.ts                Ports, demo project ID, safety checks
  app-check.ts                Optional App Check foundation
  serializers.ts              Firestore timestamp conversion
  types.ts                    Client service bundle type

src/services/
  auth/                       Foundational auth operations (no UI)
  curriculum/                 Published curriculum reads
  storage/                    Approved public file reads only
  users/                      Typed account/profile reads

functions/
  src/index.ts                healthCheck + getAuthenticatedContext
  src/config/                 Environment/runtime helpers
  src/middleware/             Authentication and role checks
  src/modules/                Implemented functions
  src/utils/                  Errors, logging, validation
  src/types/                  Functions-local role types

scripts/
  emulator-data.mjs           Persistent start/backup/restore/doctor CLI
  seed-emulator.ts            Idempotent synthetic seed
  reset-emulator.ts           Emulator-only data reset (requires --yes)
  bootstrap-admin.ts          Verified synthetic administrator bootstrap
  admin-doctor.ts             Read-only admin identity/role/claim diagnostic
  check-test-ports.mjs        Refuses isolated tests while emulators are up
  lib/emulator-data.mjs       Persistence paths, validation, snapshots, ports
  lib/admin-diagnostics.ts    Connectivity probes and precise admin failures
  lib/emulator-guard.ts       Refuses unsafe environments
  lib/seed-data.ts            Deterministic seed documents

tests/firebase/               Rules, Functions and guard tests
```

## 3. Environment variables

Use `.env.local` for local emulator development and `.env.cloud.local` (git-ignored) for
cloud-dev. `.env.example` is the committed template, `.env.emulator.example` contains the
synthetic emulator configuration, and `.env.cloud.example` is the committed cloud-dev template
(placeholders only — real web values live solely in `.env.cloud.local`).

### Client (public by design)

```text
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY=
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true
NEXT_PUBLIC_FIREBASE_CLOUD_DEV=false
NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN=false
```

In cloud-dev (`.env.cloud.local`): `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false`,
`NEXT_PUBLIC_FIREBASE_CLOUD_DEV=true`, `NEXT_PUBLIC_APP_ENV=development`, project
`gyanichacha-913e9`. The Storage bucket value is optional there; `measurementId` may be present
but analytics collection stays disabled.

### Server-only

```text
FIREBASE_ADMIN_PROJECT_ID=
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY=
```

Never prefix server credentials with `NEXT_PUBLIC_`. Never commit `.env.local` or a service-account
JSON file.

## 4. Environment resolution behaviour

`src/lib/firebase/config.ts` resolves configuration lazily; nothing is read during module load. This
keeps `next build`, static rendering and the landing page independent of a live Firebase connection.

Exactly one mode is selected (`getFirebaseMode` in `src/lib/firebase/emulators.ts`); there is
**no fallback between modes**:

- **Emulator mode (default)** — `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`. Uses `demo-gyanichacha`
  and synthetic values. Refuses any other project ID and refuses `NEXT_PUBLIC_APP_ENV=production`.
- **Cloud-dev mode** — `NEXT_PUBLIC_FIREBASE_CLOUD_DEV=true` with emulators off and
  `NEXT_PUBLIC_APP_ENV=development`. Locked to `gyanichacha-913e9`; requires API key, auth
  domain, project ID, messaging sender ID and app ID, but **not** a Storage bucket.
  `measurementId` is preserved in config but never initialized.
- **Cloud mode (staging/production)** — requires all six core client values. Since Phase 5B.1F:
  `staging` is locked to `gyanichacha-913e9`, `production` must not use the staging project
  (separate future project), and emulator mode is rejected under `staging` as well as
  `production`. Missing keys fail closed with names. See `docs/CLOUD_STAGING_GUIDE.md`.
- **Conflicting flags** (both emulator and cloud-dev true) throw immediately, as does plain
  development with neither mode enabled — a default dev server can never silently target a
  cloud project. Emulator credentials/tokens are synthetic demo values and are rejected by the
  cloud project IDs above; never point emulator mode at a live project.
- `NEXT_PUBLIC_APP_ENV` remains an explicit selector. There is no unsafe fallback to demo.
- Client env reads use **static** `process.env.KEY` accesses (`getFirebaseEnvRecord`): dynamic
  lookups defeat Turbopack compile-time inlining in browser chunks and silently empty the
  client config (found and fixed during Phase 4B.1 verification).

## 5. Client SDK initialization

`src/lib/firebase/client.ts`:

- Browser-only; server calls throw a clear error.
- Initializes exactly one Firebase app.
- Uses a global guard so Next.js hot reload does not reinitialize or reconnect emulators twice.
- Connects Auth, Firestore, Storage and Functions to loopback emulators once in emulator mode.
- Exports typed accessors: `getFirebaseApp`, `getFirebaseAuth`, `getFirebaseFirestore`,
  `getFirebaseStorage`, `getFirebaseFunctions`.
- In cloud-dev mode the Storage/Functions accessors throw a clear deferred-service error when
  called (Spark phase: Auth + Firestore only); app startup still succeeds because services are
  lazy. Never switch modes inside a running server process — `dev-mode.mjs` also clears the
  `.next/dev` client cache at startup because `NEXT_PUBLIC_*` values are inlined per mode.
- Does not initialize Analytics or behavioral tracking. A `measurementId` may be present in
  config (live project: set at project level) but collection stays disabled pending a privacy
  review and age-appropriate controls.

## 6. Admin SDK initialization

`src/lib/firebase/admin.ts` imports `server-only`, so a Client Component import fails the build.
Trusted local scripts import `admin-core.ts` directly.

- Emulator mode sets `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`,
  `FIREBASE_STORAGE_EMULATOR_HOST` and `STORAGE_EMULATOR_HOST` before initialization, and needs no
  service-account key.
- Production mode requires a non-demo project and uses Application Default Credentials by default.
  Explicit `FIREBASE_ADMIN_CLIENT_EMAIL` + `FIREBASE_ADMIN_PRIVATE_KEY` credentials are supported for
  environments where ADC is unavailable.
- Partial explicit credentials are rejected.
- The demo project ID is rejected outside emulator mode.
- Admin SDK bypasses Security Rules. Every future privileged operation must independently validate
  the actor, role/relationship, input and business invariants.

## 7. App Check

`src/lib/firebase/app-check.ts` prepares an optional reCAPTCHA Enterprise provider. It is a no-op when:

- the app is running on the server,
- emulator mode is enabled, or
- no `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` is configured.

App Check is **not enforced** in Phase 2. A debug token may only be enabled outside production.
Enabling monitoring and enforcement is a later, owner-approved step. App Check does not replace
Authentication, authorization, rules or validation.

**Phase 5J update:** web App Check uses reCAPTCHA Enterprise (10,000 assessments/month no-cost on
Spark); the site key is explicit env config, the debug flag now works only in `development` builds
(never staging/production), emulator mode stays a no-op, and enforcement remains off pending token
evidence + owner approval. Spark integration status: `docs/FIREBASE_SPARK_INTEGRATION.md`.

## 8. Local commands

```bash
npm run firebase:emulators        # build Functions, import last export, start, export on exit
npm run firebase:emulators -- --fresh  # start empty (preserves the old export as a snapshot)
npm run firebase:backup           # validated timestamped snapshot from the running suite
npm run firebase:restore          # put the newest valid snapshot into current/
npm run firebase:doctor           # read-only ports/project/Functions/persistence report
npm run firebase:seed             # seed synthetic users and curriculum (emulator only)
npm run firebase:reset -- --yes   # clear seeded Firestore data and demo Auth users
npm run admin:doctor -- --email <email>   # read-only admin identity/role/claim diagnostic
npm run admin:bootstrap -- --email <email> --role super-admin
npm run test:firebase             # isolated in-memory emulators + emulator tests
npm run functions:build           # compile functions/src to functions/lib
npm run dev:local                 # emulator mode on port 3001 (safe default; .env.local)
npm run dev:cloud                 # cloud-dev mode on port 3001 (.env.cloud.local; never with dev:local)
npm run dev                       # plain Next.js dev (uses .env.local as-is)
npm run test:overflow             # browser layout-overflow checks (needs a running server)
```

Persistent data lives outside Git (`D:\GyaniChacha\emulator-data` by default; override with
`GYANICHACHA_EMULATOR_DATA_DIR`). `npm run test:firebase` refuses to start while the persistent
suite holds the standard ports, because it always uses its own in-memory suite and must never touch
the persistent export. Stop the persistent suite before running it.

Seed/reset refuse to run unless the verified demo emulator environment is present (loopback
hosts + `demo-gyanichacha`); cloud-dev flags are refused explicitly. There is no cloud
seed/reset path.

See [EMULATOR_GUIDE.md](EMULATOR_GUIDE.md) for ports, accounts and troubleshooting.

## 9. Live project status and production setup (not performed)

As of 2026-12-11 the owner's live project exists on the **Spark** plan
(`gyanichacha-913e9`, web app “GyaniChacha Web”, default Firestore database present, authorized
domain `localhost`). Phase 4B.1 verified it read-only: web config retrieved via
`apps:sdkconfig`, SDK initializes Auth/Firestore in cloud-dev, and a rules-shaped read returns
**permission-denied** — expected because no rules have been deployed yet. That is a correct
deny-by-default response, not a connectivity failure.

Still requires explicit owner approval before any step:

1. Choose/confirm the production region deliberately and enable Authentication with the approved
   sign-in methods and child-account/consent policy (Phase 4).
2. Deploy `firestore.rules` + `firestore.indexes.json` after owner review (inspect the current
   rules first: they are emulator-validated and deny-by-default; do not weaken them to make a
   connection test pass).
3. Create/confirm a Storage bucket with the intended residency/lifecycle policy — deferred
   until a feature needs it (live Storage beyond free tier needs Blaze).
4. Configure App Check with the chosen provider and monitor before enforcing.
5. Provide Admin credentials via **Application Default Credentials** (service account created in
   the Google Cloud console / workload identity) or a managed secret store. Note: Firebase CLI
   login (`gyanichachatech@gmail.com`) does **not** grant Admin SDK credentials, and no service
   account private key has been requested or stored for this project. Until ADC/secrets exist,
   server/Admin paths stay emulator-only by design.
6. Set `NEXT_PUBLIC_APP_ENV=production`, emulators off, cloud-dev off, and all client values.
   Never deploy emulator or cloud-dev mode.
7. Add budget alerts, monitoring, log retention and incident runbooks.
8. Deploy functions only after security, privacy and cost review (live Functions require Blaze).

## 10. Services that require billing for live deployment

Local emulators are free. The live project is on **Spark** (no Blaze billing enabled in
Phase 4B.1). Live usage that would eventually require Blaze:

- Cloud Functions execution and outbound networking.
- Cloud Storage usage beyond the free tier and egress.
- App Check with reCAPTCHA Enterprise, depending on provider terms.
- Any future AI provider, payment provider, email/SMS or monitoring service.

Phase 4B.1 created no cloud resources and deployed nothing. Auth + Firestore in cloud-dev mode
stay within Spark; Storage/Functions accessors are deferred so nothing accidentally consumes
paid services.

## 10a. Security headers (Phase 4B.6)

`next.config.ts` serves env-aware headers on all routes: a Content-Security-Policy
(`default-src 'self'`; `apis.google.com` script/frame allowances required for Google
sign-in; emulator origins only outside production), `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`,
`Permissions-Policy` (camera/microphone/geolocation disabled), and HSTS in production
only. Verified in-browser (auth/Google popup flows pass under the policy).

## 11. Temporary development diagnostics

`/dev/firebase` (localized `[locale]/dev/firebase`) is development-only (404 in production
builds, verified in Phase 4B.1). It reports active mode, app env, emulator/cloud-dev status,
project ID, endpoint kind, config-key presence (never values), analytics status, and a browser
probe (`FirebaseProbe`) that separately reports Auth/Firestore SDK initialization, Storage/
Functions availability, and the outcome of one content-hidden, rules-shaped read
(`curricula` where `status == published` and `visibility == public`, limit 1). Probe outcomes:
success / permission-denied (reachable, rules withheld — expected on the live project before
rules deployment) / failed / skipped. It is not an admin dashboard and exposes no credentials
or student data. Screenshots: `docs/screenshots/phase4b1/`.

## 12. Known limitations

- Live project exists (Spark) but **no rules/indexes/functions/hosting are deployed**; cloud
  reads are permission-denied until the owner approves a rules deployment. Indexes are defined
  locally and emulator-tested only.
- No Admin SDK credentials (ADC/secrets), App Check provider keys or Blaze billing are configured
  for the live project. CLI login alone does not provide Admin credentials.
- Cloud Storage and Cloud Functions are deferred in cloud-dev mode (accessors throw a clear
  deferred error); do not add features that require them until their phase is approved.
- Analytics measurementId exists at project level but collection is never initialized in code.
- Emulator data persists in `D:\GyaniChacha\emulator-data` (current export, snapshots and
  quarantine) across graceful restarts since Phase 5B.1B. An abrupt kill or power loss can still lose
  changes made since the last successful export; take manual backups at milestones.
- Storage reset does not delete objects; the reset script only clears Firestore and demo Auth users.
- Parent/teacher access to private Storage requires server-generated signed URLs, which are not built.
- Upload validation (type, size, malware scanning) is not built because uploads are denied.
