# Cloud Staging Guide — Environment Architecture (Phase 5B.1F)

**Status:** Readiness only. Nothing is deployed to `gyanichacha-913e9`; no billing enabled.
**Verified:** 2026-12-12 via read-only Firebase CLI (signed in as the owner account).

## 1. Environments

| Environment           | Firebase project               | Selected by                                                                                                                   | Data                                                                 |
| --------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **Local development** | `demo-gyanichacha`             | `npm run dev:local` (emulators)                                                                                               | Synthetic only; persistent exports in `D:\GyaniChacha\emulator-data` |
| **Cloud staging**     | `gyanichacha-913e9`            | `NEXT_PUBLIC_APP_ENV=staging` + `cloud` mode config (production build/env), or explicit `dev:cloud` for read-only-ish probing | Curated reference data only (future); **no emulator export import**  |
| **Future production** | Separate project (not created) | `NEXT_PUBLIC_APP_ENV=production`                                                                                              | Not in scope for 5B.1F                                               |

## 2. Enforcement (implemented + tested)

Client config resolution (`src/lib/firebase/config.ts`, `emulators.ts`) is fail-closed:

- Exactly one mode (`emulator` | `cloud-dev` | `cloud`); conflicting flags throw. There is **no
  silent fallback** between emulator and cloud, and no mixed SDK connections (emulator connection
  happens only in emulator mode).
- Emulator mode: demo project only; rejected under `staging` and `production` app envs.
- `cloud-dev` (local probing): `development` env + project locked to `gyanichacha-913e9`;
  Storage bucket optional; Analytics never initialized.
- `cloud` mode: all six client values required (missing keys are named in the error).
  - `staging` → project must be `gyanichacha-913e9`.
  - `production` → must **not** be the staging project (prevents accidental promotion of staging).
  - Demo project is rejected outside emulator mode.
- `dev:cloud` launcher refuses to start without a valid `.env.cloud.local` and a correct
  project ID; it never falls back to emulators. Credential operations (register/login/Google/
  reset) still refuse outside emulator mode (`assertEmulatorAuthAvailable`) — cloud auth
  enablement is a separate reviewed step, intentionally not done here.
- Functions runtime: emulator signals in a staging/production runtime throw
  (`assertSafeRuntime`); synthetic provisioning/verification requires demo project **and** an
  emulator signal (`isSyntheticEmulatorEnvironment`) — see Functions inventory.
- Admin/seed/reset/bootstrap scripts pin `demo-gyanichacha` and refuse live projects.

Tests: `tests/config/firebase-mode.test.ts` (staging lock, production separation, mixed-mode
rejection, missing-config fail-closed) and `tests/config/cloud-env.test.ts` (synthetic gate,
runtime safety) — all passing in the 128-test unit run.

## 3. Verified cloud preflight (read-only, 2026-12-12)

| Check                  | Result                                                                                     | Source                            |
| ---------------------- | ------------------------------------------------------------------------------------------ | --------------------------------- |
| CLI identity           | Signed in as owner Gmail account                                                           | `firebase login:list`             |
| Accessible projects    | Exactly one: `gyanichacha-913e9` (#976320644909)                                           | `firebase projects:list`          |
| Web apps               | 1 registered: “GyaniChacha Web” (`1:976320644909:web:baa10374184c15165cb5a4`)              | `firebase apps:list`              |
| Firestore database     | `(default)`, STANDARD / FIRESTORE_NATIVE, **asia-south1**, `freeTier: true`                | `firestore:databases:list --json` |
| Functions deployed     | `functions:list` **failed via CLI** — treated as “none verified”; confirm in Console       | CLI error (detail unavailable)    |
| Storage buckets        | Not listable via Firebase CLI — owner Console check required                               | —                                 |
| Auth providers/domains | Not readable via Firebase CLI — owner Console check required (see `CLOUD_AUTH_SETUP.md`)   | —                                 |
| Billing plan           | Not shown by CLI; `freeTier: true` is consistent with Spark — owner Console check required | —                                 |
| Enabled APIs           | Not enumerated read-only here — owner Console (APIs & Services) check required             | —                                 |

Never print tokens/keys: all of the above was obtained without exposing credentials; web config
values live only in git-ignored `.env.cloud.local`.

## 4. What “staging-ready” still requires (owner approvals in order)

1. Billing decision (Blaze) + budget alerts/spend caps (see `FIREBASE_COST_ESTIMATE.md`).
2. Accounts-domain refactor review: split the emulator gate so real provisioning works in cloud
   while `syntheticVerifyGuardian` stays emulator-only (see inventory).
3. Region decision: Functions should deploy to **asia-south1** (matches Firestore + users);
   today `setGlobalOptions` pins `us-central1` — changing it is a deploy-phase code change.
4. Auth credential enablement in cloud mode (reviewed change removing the emulator-only auth
   refusal for staging builds) + Console provider/domain/email-template setup.
5. App Check provider registration + monitor-before-enforce rollout.
6. Rules/indexes deploy, curated reference-data initialization, cloud admin bootstrap
   (separate ADC-based process — design in `CLOUD_SECURITY_CHECKLIST.md`).

Until those approvals land, `dev:cloud` remains a probing mode and the app must not be pointed
at staging for write journeys.

## 5. Phase 5J addendum (2026-12-13)

Items 2–4 above are now **code-prepared** (not deployed): gate split with default-deny
`stagingTesters/{uid}` membership, region prepared to asia-south1, cloud-dev Auth enabled for
approved adult testers, typed capabilities, dry-run reference-data + cloud-admin tools. Verified
read-only: default DB present, remote indexes empty, unauthenticated read `permission-denied`.
Billing (item 1) remains owner-postponed; execution steps: `docs/SPARK_TO_BLAZE_UPGRADE.md`.
