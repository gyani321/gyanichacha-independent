# Spark Backend Architecture — Phase 5J.1 (trusted Next.js backend, shared handlers)

## Decision (ADR-038, recorded in DECISIONS.md)

Sunshine constraint: Cloud Functions need Blaze, but the Spark project must serve real dashboards/CMS now. Instead of duplicating 83 callables, the Next.js server **invokes the canonical handlers directly**: firebase-functions v2 `CallableFunction.run(CallableRequest)` executes the identical handler the deployed Functions transport will use. Verified by probe against the emulator (health, unauthenticated throw, authenticated read) and end-to-end through the route (see PHASE_05J1_REPORT.md).

## Flow

```text
Browser service (accounts/admin/curriculum/cms/dashboard)
  -> callBackend(name, args)                       src/lib/firebase/callable-transport.ts
     transport = capabilities.backendTransport
       emulator-callables | cloud-functions  -> httpsCallable (unchanged legacy path)
       nextjs-api (Spark)                    -> POST /api/backend/<name> + Bearer ID token
  -> Route Handler (Node)                          src/app/api/backend/[callable]/route.ts
     guards: EXPLICIT allowlist (75 allowed / 2 storage-gated / 6 hard-denied: synthetic +
             guardian ops), 1 MB body bound, rate limit, storage-dependency denial,
             cloud staging/suspension pre-check, no-store response,
             token verification (Admin SDK, checkRevoked, project-pinned)
  -> invokeBackendCallable                         src/server/backend-handlers.ts
     assertBackendEnvironment (pin + no emulator vars in cloud)
     handler.run({ data, auth: { uid, token } })  <- auth ONLY from verified token
  -> Canonical handler in functions/src/**         (compiled functions/lib)
     assertBackendAccountAccess / requireAdmin / loadCmsCaller
       emulator: allowed | cloud: staging flag + allowlisted project + verified
                 + active unexpired stagingTesters/{uid} (re-read every call)
     stored role/status, scopes, ownership, transactions, audit — unchanged
```

Frontend service interfaces are identical across transports; only the transport branch differs. No silent fallback: transport derives from the locked mode + explicit deployed flags. Future Blaze = set `NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED=true` after deployment verification; the same handlers then serve via Cloud Functions and the Next route becomes unused (kept harmless).

## Callable classification (83 exports)

| Class | Callables | Spark Next backend |
|---|---|---|
| Storage-independent, adult/staff | healthCheck (public), getAuthenticatedContext, getMyAccount, requestAccountProvisioning, getOnboardingState, saveOnboardingProgress, completeOnboarding, updateAcademicPreferences, getPersonalizedDashboard (adult path), getAdminContext, getAdminOverview, listAdminUsers, listAdminAuditLogs, all curriculum CRUD (26), chapters/topics (10), contributors (7), content revisions (6), review/publish (8), importContentRows, notifications (2), getCmsOverview, getAsset (metadata read) | ✅ via route + staging gate |
| Storage-dependent | createUploadIntent, finalizeAsset (+ client upload/download UI) | ❌ denied at route (`failed-precondition` …requires Cloud Storage (Blaze)) and in upload-service before any intent |
| Publishing guard | publishRevision of revisions referencing assets | Handlers already require verified assets (`assertAssetUsable`); unverified/unavailable assets cannot publish. Text/external-video revisions publish normally |
| Synthetic development only | syntheticVerifyGuardian | ❌ emulator-only permanently (hard gate in handler) |
| Restricted minor/guardian | createGuardianLearnerProfile, grant/decline/withdrawLearnerConsent, getGuardianDashboard, parent paths in onboarding/dashboard | Handlers enforce parent+consent server-side; without synthetic verification a cloud learner can never leave `pending_verification`, so no real minor access is possible. Adult paths unaffected |
| Other infra dependency | none beyond above (no App Check enforcement, no signed URLs in Spark paths) | — |

## Security invariants

- Admin SDK bypasses Firestore rules → every handler re-reads stored `users/{uid}` role/status, `stagingTesters/{uid}` (cloud), contributor scopes and ownership. Client uid/role/status are never read.
- Route adds: project pin (`gyanichacha-913e9` cloud / demo emulator), emulator-variable rejection in cloud, 1 MB body bound, 180 req/min/client limiter, `Cache-Control: private, no-store`, generic error messages for unexpected failures.
- No generic Firestore read/write endpoint exists; only named canonical handlers.
- Backend is localhost-only for controlled testing (dev:cloud binds the normal Next dev server); never expose publicly.

## Build/runtime coupling

`src/server/backend-handlers.ts` loads `functions/lib/index.js` by absolute path from the project root (Turbopack chunk-relative requires fail). `scripts/dev-mode.mjs` (cloud) builds Functions before starting Next. `npm run validate`/`test:firebase` already build first. Handlers and route must be rebuilt together after Functions changes (`npm run functions:build`).
