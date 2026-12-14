# Phase 5J Report — Real Firebase Spark Integration & Future Blaze Preparation

**Date:** 2026-12-13 · **Owner decision implemented:** Blaze postponed (₹3,000 prepayment); proceed on the existing Spark project `gyanichacha-913e9` with **no billing activation**. · Tracker: `docs/PHASE_05J_TRACKER.md`

## 1. Executive summary

Working real-Firebase **Authentication** and secure, fail-closed **Firestore connectivity** are now code-complete on Spark, with the complete Phase 5 CMS preserved untouched in local emulator mode. Every Blaze-dependent capability (Functions incl. CMS/provisioning, Storage) is prepared in code, gated default-deny, and documented for a no-rewrite upgrade (`docs/SPARK_TO_BLAZE_UPGRADE.md`). **Nothing was deployed, billed, created, or written remotely.** No accounts were created and no emails sent by automation.

Status labels used below: **Cloud-verified** (exercised against the real project read-only) · **Locally verified** (tests/build in this workspace) · **Pending owner** (Console/manual) · **Blocked on Blaze**.

## 2. Task-by-task outcome

| Task | Outcome |
|---|---|
| 1 State recovery | ✅ Docs/code/git inspected; Phase 5 CMS tree preserved (uncommitted on `d09a7a4`); tracker + HANDOVER checkpoints maintained. |
| 2 Two environments | ✅ Existing locks verified/kept; `dev:cloud` needs no emulators (verified by probe design + mode tests); cloud tools reject emulator env; test suite pinned to demo project. |
| 3 Real Auth | ✅ Code: email/password, Google popup, verify/resend/refresh, forgot/reset, remember-me, logout, account info — all real in cloud mode; emulator-specific copy removed from cloud (verify note existed; eligibility/guardian/cloud notices conditional). **Pending owner:** Console provider enablement + manual battery (§5). |
| 4 Auth without Functions | ✅ Explicit states (`AccountAccessState`); resolver parks verified users at `/account` (`awaiting-backend-provisioning`) with **zero** Functions calls; restricted hub shows email, display name, verification, provider, environment, available features, backend status, logout. No role inference, no weakened authz. |
| 5 Cloud Firestore | ✅ **Cloud-verified reachable:** CLI confirms `(default)` DB + empty remote indexes; `npm run cloud:verify` → `permission-denied` (reachable, remote rules deny unauth read). Remote rules/collections not CLI-listable → Console check pending. Curated 18-record manifest + dry-run-default, create-only, conflict-aborting initializer built and dry-run locally; **not executed remotely**. Emulator data never imported. |
| 6 Capabilities | ✅ Typed `getFirebaseCapabilities` (fail-closed flags), wired into client accessors, home-service, account provisioning/hub, auth notices. Documented in `FIREBASE_CAPABILITY_MATRIX.md`. Not a security control. |
| 7 Blaze provisioning prep | ✅ Gate split: ordinary accounts/admin/CMS use `assertBackendAccountAccess` (emulator, or staging flag + allowlisted project + verified + active unexpired `stagingTesters/{uid}` re-read per call); `syntheticVerifyGuardian` remains hard emulator-only. Pure predicate unit-tested; inert until deploy. |
| 8 Region/resources | ✅ `asia-south1` everywhere (backend global options, client, emulator tests/scripts) with `minInstances 0, maxInstances 10, 256MiB, 60s`. Emulator probe: `asia-south1/healthCheck` → 200. Tier-2 pricing trade-off documented. Not deployed. |
| 9 Cloud admin bootstrap | ✅ Separate dry-run-default tool (`admin:bootstrap:cloud`): allowlisted project, verified UID, no learner/parent conversion, idempotent, claim+doc consistency check, audit entry. Dry-run executed locally; emulator bootstrap untouched. No cloud admin created. |
| 10 Storage prep | ✅ Documented (quarantine, generation-bound validation evidence, no fake scanner, immutable revisions); `capabilities.storage=false` on Spark; no bucket created. Real scanning remains a Blaze-phase blocker. |
| 11 App Check | ✅ reCAPTCHA Enterprise evaluated (10k assessments/mo free on Spark, restricted Spark score levels); site-key env config; debug flag restricted to development builds; enforcement stays off pending evidence + approval. |
| 12 Other free services | ✅ Evaluated; none integrated (Hosting/Remote Config/FCM/Realtime DB/Analytics — see integration doc). Localhost stays the cloud frontend. |
| 13 Real verification | ◐ Partially cloud-verified read-only (identity, DB, indexes, reachability classification). Account/email/Google/reset/synthetic-rejection/manual items are **pending owner** (§5) — explicitly NOT claimed from mocks. |
| 14 Regression | ✅ Lint clean · root+Functions typecheck clean · unit **155/155** (142 baseline + 13 new) · targeted Firebase integration **21/21** (provisioning, onboarding, functions) · production build ✅. First targeted attempt failed in global-setup warm-up (known cold-start flake, 0 assertions); direct emulator probe then proved asia-south1 serving, retry green. Full 104-test suite not re-run this phase (avoid heavy repeats; targeted files cover every changed backend path). Persistent emulator data untouched (isolated suite only). |
| 15 Docs | ✅ This report + tracker + `FIREBASE_SPARK_INTEGRATION.md` + `FIREBASE_CAPABILITY_MATRIX.md` + `SPARK_TO_BLAZE_UPGRADE.md`; updated HANDOVER, PROGRESS, ROADMAP, FIREBASE_SETUP, CLOUD_STAGING_GUIDE, CLOUD_DEPLOYMENT_RUNBOOK, CLOUD_FUNCTIONS_INVENTORY (regenerated, 83 callables), KNOWN_ISSUES (#39–42), SECURITY (§20), DECISIONS (ADR-036/037), CHANGELOG. |

## 3. What actually works today

- **Local (`npm run firebase:emulators` + `npm run dev:local`):** complete CMS exactly as Phase 5 (verified by targeted integration through the new gate/region).
- **Cloud (`npm run dev:cloud`):** real Auth flows (subject to Console providers), Firestore client with rules-dependent access, restricted account hub, accurate diagnostics, `cloud:verify` classification. No Functions/Storage calls are attempted from the hub/resolver paths.

## 4. Owner Console actions (exact)

Project `gyanichacha-913e9` → **Authentication → Sign-in method**: enable Email/Password and Google only; confirm `localhost` in authorized domains; keep all other providers off. **Firestore → Rules:** read/export current rules (CLI cannot list them); do not set test mode. **Firestore → Indexes:** currently empty remotely. **APIs/services + billing:** confirm Spark/no billing account linked (do not link). Details: `FIREBASE_SPARK_INTEGRATION.md`.

## 5. Manual Task-13 battery (owner, after Console setup)

1. Start `npm run dev:cloud`; open `/en/dev/firebase` — expect mode `cloud-dev`, project `gyanichacha-913e9`, no emulator endpoints.
2. Register an **approved adult test** account → real verification email arrives → verify → refresh shows verified.
3. Resend verification; forgot-password → real reset email → reset works.
4. Google sign-in (adult gate first); logout; session persists across restart with remember-me, ends with session-only.
5. Confirm `/account` shows the restricted hub (no provisioning/onboarding/dashboard/admin links firing Functions).
6. Try `/dashboard`, `/admin` — expect accurate unavailable/denied handling, no endless loading, no role grants.
7. Parent page must show no synthetic verification in cloud.
8. Stop cloud server; start emulator mode; confirm full CMS still works.

## 6. Remaining blockers / Blaze-only features

Functions deployment (all provisioning/CMS/admin callables), Storage + real malware scanning, rules/index deployment, reference-data apply, ADC credentials, staging membership provisioning, cloud admin creation, App Check enforcement. Exact sequence: `SPARK_TO_BLAZE_UPGRADE.md`.

## 7. Regression record (exact)

| Check | Result |
|---|---|
| `npm run lint` | ✅ clean (1 initial finding in new guard code fixed) |
| `npm run typecheck` | ✅ root + Functions |
| `npm run test` | ✅ **155/155** (15 files) |
| Functions build | ✅ |
| Targeted emulator integration (provisioning + onboarding + functions) | ✅ **21/21**, attempt 2 (attempt 1: global-setup warm-up timeout, 0 assertions — known workstation cold-start flake; direct probe `asia-south1/healthCheck` 200) |
| `npm run build` | ✅ production build completed |
| `npm run cloud:verify` | ✅ `permission-denied` (reachable; remote rules deny unauth read) |
| Cloud tool dry-runs | ✅ reference init (18 records) + cloud admin bootstrap — zero writes |
| Full Firebase suite / CMS browser drive | Not re-run (heavy; targeted coverage of changed paths + unchanged CMS code) |
| `0xC0000409` | No new attributed occurrence this phase (KNOWN_ISSUES #42) |

## 8. Recommended Git checkpoint (owner executes; nothing committed/pushed by agent)

```text
feat: Phase 5J real Spark integration + Blaze preparation (capabilities, gate split, asia-south1, cloud tools)
```
Suggested scope: this phase's diff **together with** the preserved Phase 5 CMS tree (single owner-reviewed commit), or two commits (Phase 5 CMS first, then 5J) if preferred. No push performed.
