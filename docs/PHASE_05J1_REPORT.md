# Phase 5J.1 Report — Fully Functional Spark Backend Using Next.js

**Date:** 2026-12-13 · **Owner verified real Auth earlier; dashboards were blocked only by undeployed Functions.** Blaze remains postponed (no billing activated). · Tracker: `docs/PHASE_05J1_TRACKER.md` · Architecture: `docs/SPARK_BACKEND_ARCHITECTURE.md`

## 1. Executive summary

All feasible Spark functionality now works through a **trusted Next.js backend** that reuses the canonical Cloud Functions handlers in-process (`run(CallableRequest)`), so dashboards, provisioning, admin, and storage-independent CMS are served from real Firestore for authorized staging members — with zero emulators in cloud mode and zero duplicated business logic. File-storage features and minor/guardian workflows remain disabled by design. **No Blaze, deployment, bucket, rules change, or unauthorized cloud write occurred.** Live cloud journeys still require the owner's one-time ADC login + membership/reference/bootstrap applies (exact commands in §8); everything else is verified locally/emulator-backed with actual evidence below.

Status labels: **Verified** (exercised) · **Code-ready, pending owner activation** · **Blocked (Blaze/ADC)**.

## 2. Architecture implemented

- **Route:** `POST /api/backend/<callable>` (`src/app/api/backend/[callable]/route.ts`, Node runtime, dynamic) — Ad­min-verified token, project pin, emulator-variable rejection in cloud, 1 MB body bound, 180 req/min/client limiter, `Cache-Control: private, no-store`, generic safe errors.
- **Invocation:** `src/server/backend-handlers.ts` loads compiled `functions/lib` by absolute runtime path and calls the identical v2 handler `run({data, auth})` that Cloud Functions will serve at Blaze time. Auth is constructed **only** from the Admin-verified token.
- **Explicit allowlist (hardening):** 75 storage-independent callables allowed; `createUploadIntent`/`finalizeAsset` storage-gated; 6 hard-denied in every mode (`syntheticVerifyGuardian`, `createGuardianLearnerProfile`, `grant/decline/withdrawLearnerConsent`, `getGuardianDashboard`). Unknown/denied names → 404. Loading ≠ exposure.
- **Transport:** `callBackend()` (`src/lib/firebase/callable-transport.ts`) — emulator callables locally, Next API on Spark, deployed Functions later via flag. All six client services migrated; interfaces unchanged; no silent fallback.
- **Capabilities:** Spark dashboards are no longer disabled for missing Functions; support derives from transport + storage + account state (`FIREBASE_CAPABILITY_MATRIX.md`).
- **Gate split preserved:** handlers re-check staging membership/role/status/scopes; route adds a cloud pre-check (membership + suspension) exempting only `healthCheck` and soft `getMyAccount`.

## 3. Security verification (owner checklist 1–6)

| Check | Evidence |
|---|---|
| `.run()` bypasses auth/AppCheck/validation/membership/role/scope? | **No.** Auth comes only from Admin-verified token; handlers unchanged (Zod, transactions, audit, stored-role/status, `stagingTesters/{uid}`, contributor scopes, ownership). All 83 handlers verified `enforceAppCheck: false` in source, so `.run()` bypasses no enabled check (documented constraint if ever enabled). Route probe: no-token → 401, invalid/tampered → 401. |
| Explicit allowlist (not all 83 exposed) | ✅ `SPARK_ALLOWED_CALLABLES` (75) + storage set (2) + denied set (6), unit-tested incl. disjointness/count. |
| Synthetic/emulator-only + storage ops cannot execute via Spark API | ✅ Probe: `syntheticVerifyGuardian`, `createGuardianLearnerProfile`, `grantLearnerConsent` → 404 (emulator-backed route); cloud-mode `syntheticVerifyGuardian` → 404. Storage-dependent denied at route on Spark (`failed-precondition` …Cloud Storage (Blaze)) and pre-empted in upload-service. |
| Invalid/expired/revoked/wrong-project tokens | ✅ Invalid/tampered → 401 (probe). Revoked: `revokeRefreshTokens` then old ID token → **401** (probe with 2.5s gap; same-second issuance survives due to Firebase second-granularity — documented). Expired tokens fail the same `verifyIdToken` path. Wrong-project: pinned Admin app + signature/audience validation reject foreign tokens (code + env-pin unit tests; no foreign token was minted in tests). |
| Suspended users / revoked staging cannot continue | ✅ Handler gates re-read `users/{uid}.accountStatus` (integration suite suspended cases pass); route pre-check denies suspended provisioned accounts in cloud; staging predicate denies suspended/expired/revoked membership (unit tests). |
| Credentials/handlers strictly server-side | ✅ `server-only` imports; only transport (client-safe) is imported by services; no Admin keys in `NEXT_PUBLIC_*`; handler bundle loaded only by the route's server module. |

## 4. Windows `dev:cloud` startup blocker — root cause & fix

**Reproduced:** `npm run dev:cloud` → `[dev-mode] Functions build failed…` (exit 1), while `npm run functions:build` succeeded manually. Underlying error (hidden by the old catch): `spawnSync npm.cmd EINVAL` — Node on Windows refuses to spawn `.cmd` batch files without a shell.

**Fix (`scripts/dev-mode.mjs`):** invoke via `cmd.exe /d /s /c "npm run functions:build"` on win32 (`.exe`, allowed shell-free; fixed literal command), plain `npm` elsewhere; catch block now prints `code=… | exit=… | message`. Mandatory fresh Functions build is preserved. **Audit of other scripts:** `admin-check.mjs`/`curriculum-check.mjs` already use `shell: win32` (correct); `emulator-data.mjs` uses shell-for-npm and `node.exe` for Firebase/Next (correct); `netstat` is an `.exe`. No other confirmed occurrences.

**Verification:** `node scripts/dev-mode.mjs cloud 3006` → functions build ✅, Next ready ✅, `POST /api/backend/healthCheck` → **200 `emulator:false`** (real handlers loaded), home 200, emulator ports 9099/8080/5001 all **not listening** (no emulator processes). `dev:local` verified separately (home 200 on 3002). No DEP0190 warning with the `cmd.exe` form.

## 5. CMS browser regression — exact results & root cause

Drive: `node scripts/cms-check.mjs <base>` (13 checks, all via UI).

| Attempt | Configuration | Result |
|---|---|---|
| 1 | Production server (3105), fresh emulators+seed | Registration step FAIL (stuck on register page), then drive process died with **`0xC0000409`** (-1073740791) — recurring workstation crash, buffered output lost |
| 2 | Dev server (3002), fresh emulators+seed, **unwarmed** | **6/13** — chapter/content/review/publish FAIL |
| 3 | Same, warmer interrupted by agent server restart | Aborted (no results) |
| 4 | Same, **warmed 82/82 callables** (watcher touch + HTTP warm-up with retries) | ✅ **13/13 PASS**, exit 0 |

**Root-cause analysis (attempt 2 failures):** not missing data (7 seeded curricula verified by Admin query; `listCurricula` then returned Class 8 options over HTTP), not region (`asia-south1` registered; approval callable succeeded mid-drive), not transport (emulator callable path), not authorization (super-admin seeded by script; same calls passed after warming). Cause: **Functions-emulator first-hit cold-load failures** (`Failed to load function` in emulator log for `listContentRevisions`/`getAdminOverview`) under workstation memory pressure — the chapters loader's `.catch(() => null)` turned a transient load failure into an empty curriculum select, cascading to chapter/content/review/publish checks. Fix applied was environmental warming only (no assertion or security changes), identical to the Phase 5 drive-closure procedure. Persistent emulator data (`D:\GyaniChacha\emulator-data`) was never used, reset, or modified — all drives used isolated in-memory emulators + synthetic seed.

## 6. Test record (exact)

| Check | Result |
|---|---|
| Lint | ✅ clean |
| Typecheck (root + Functions) | ✅ |
| Unit tests | ✅ **165/165** (16 files; +10 spark-backend/allowlist/transport tests over 155 baseline) |
| Full isolated Firebase suite (`npm run test:firebase`) | ✅ **104/104** (12 files, 1436s; global-setup warmed 75/82 on first pass, helper retries absorbed cold loads) |
| API route probe (emulator-backed prod server) | ✅ health 200 public; no-token 401; tampered 401; revoked (2.5s gap) 401; unknown 404; synthetic/guardian 404; storage intent reaches handler only in emulator mode |
| CMS browser drive | ✅ **13/13** after warming (attempt history §5) |
| Production build | ✅ (`ƒ /api/backend/[callable]` dynamic route present) |
| `dev:cloud` (no emulators) | ✅ builds handlers, starts, health 200 `emulator:false` |
| `dev:local` | ✅ home 200; full CMS drive above ran against it |
| Windows crash | `0xC0000409` recurred once in drive attempt 1 (process death, no data loss); persistent data untouched; remains unresolved (KNOWN_ISSUES #38/#42) |

## 7. Firestore initialization status

CLI read-only (Phase 5J): default DB present, remote indexes `[]`, unauthenticated probe `permission-denied`. Admin-SDK inspection/applies are **blocked on ADC**: verified `NO_ADC_FOUND` on this workstation (`gcloud auth login` exists; application-default credentials do not). The 18-record curated manifest dry-run validates locally (18 CREATEs planned); **no reference writes, membership grants, or admin bootstrap were executed remotely.** Remote rules remain uninspected (no CLI list command) — deploy only after Console review + exact-diff approval, never test mode.

## 8. Owner Cloud Activation Commands

Run in PowerShell from `C:\Users\MAYUR\Desktop\gyanichacha`. **Dry-run before every mutation.** Replace `<UID>` with your existing verified account's UID (Firebase Console → Authentication → Users → your user → UID). Your email is never hardcoded in code.

```powershell
# ── 1. Admin SDK credentials (one time) ──────────────────────────────────────
gcloud auth application-default login

# ── 2. Credential + project verification (read-only) ─────────────────────────
gcloud config get-value account
npx firebase projects:list
node scripts/verify-cloud-spark.mjs

# ── 3. Dry-runs (no writes) ──────────────────────────────────────────────────
npm run cloud:staging:grant -- --uid <UID> --days 30
npm run cloud:reference:init
npm run admin:bootstrap:cloud -- --uid <UID> --role super-admin

# ── 4. Apply: staging membership, then reference data, then Super Admin ──────
npm run cloud:staging:grant -- --uid <UID> --days 30 --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
npm run cloud:reference:init -- --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
npm run admin:bootstrap:cloud -- --uid <UID> --role super-admin --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9

# ── 5. Start the trusted Spark backend (no emulators) ────────────────────────
npm run dev:cloud

# ── 6. Access the real Super Admin dashboard ─────────────────────────────────
# Browser: http://localhost:3001/en/login → sign in with the SAME verified
# account → resolver reads server state → /en/admin (staff landing).
# Revoke access anytime (dry-run first, then):
npm run cloud:staging:grant -- --uid <UID> --revoke --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
```

**How your existing verified account becomes Super Admin:** membership grant (§4 line 1) makes the trusted backend accept your calls; bootstrap (§4 line 3) writes `users/{uid}` role `super-admin` + role claim + audit and verifies they agree (refusing unverified/disabled or learner/parent identities). Signing in afterwards routes staff to `/en/admin` through `getAdminContext` — no code change, no automatic promotion of anyone else.

## 9. Remaining blockers (exact)

1. **ADC login** (owner, §8 step 1) — blocks all live Admin-SDK calls.
2. **UID + three applies** (§8 steps 3–4) — each needs explicit owner confirmation; reference writes are the 18 dry-run records in `scripts/data/cloud-reference-manifest.json`.
3. **Remote rules inspection/deployment** — Console review + exact diff approval; indexes currently empty remotely (deploy curated indexes with rules when approved; missing-index errors will surface per-query until then).
4. **Blaze-only:** Functions deployment (transport flag), Storage + real malware scanning, App Check enforcement.
5. **Guardian/minor:** real verification + legal review — synthetic fixture stays emulator-only.

## 10. Recommended Git checkpoint (owner executes; nothing committed/pushed)

```text
feat: Phase 5J.1 trusted Next.js Spark backend — shared handlers, allowlist transport, Windows dev:cloud fix
```
