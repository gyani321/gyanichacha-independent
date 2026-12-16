# Firebase Capability Matrix — Phase 5J

Source of truth in code: `getFirebaseCapabilities()` in `src/lib/firebase/capabilities.ts`.
Capabilities are UX/routing signals only — **never security controls**. Backend authorization and Firestore/Storage rules remain authoritative, and every protected destination still enforces its own server checks.

**Environment badge (Phase 5J.2):** admin UI labels derive from verified runtime config via
`getEnvironmentBadgeKind()` (`src/lib/firebase/capabilities.ts`) — emulator →
`Dev · Emulator`; cloud-dev/cloud with `nextjs-api` transport → `Cloud Dev · Firebase Spark`;
verified `cloud-functions` transport → `Cloud · Firebase Functions`. The overview notice is
mode-conditional likewise (cloud counts are real Spark records, never described as emulator
data). `dev:cloud` binds exclusively to `127.0.0.1` (verified).

| Capability | Local emulator (`dev:local`) | Cloud Spark (`dev:cloud`) | Future Blaze (after verified deploy) |
|---|---|---|---|
| `auth` (real/emulated client) | ✅ emulator | ✅ real Firebase Auth (approved adult testers) | ✅ |
| `firestoreClient` | ✅ emulator | ✅ real DB where rules allow | ✅ |
| `backendTransport` | `emulator-callables` | `nextjs-api` (trusted Next route, Phase 5J.1) | `cloud-functions` (after `…_FUNCTIONS_DEPLOYED=true`) |
| `trustedBackend` / `functions` | ✅ emulator callables | ✅ Next API transport (same handlers) | ✅ deployed Functions |
| `storage` | ✅ emulator | ❌ requires Blaze → upload UI + route denial | ✅ only after bucket + flag |
| `cmsFunctions` | ✅ | ✅ storage-independent CMS via Next transport | ✅ |
| `provisioning` | ✅ | ✅ for staging members via Next transport | ✅ |
| `syntheticGuardianVerification` | ✅ emulator fixture only | ❌ **never in cloud** | ❌ emulator only, permanently |
| `appCheckEnforced` | ❌ (foundation only) | ❌ monitor-only prep | ❌ until token evidence + owner approval |

## Account access states (Phase 5J)

`signed-out` · `email-unverified` · `authenticated-verified` · `awaiting-trusted-backend-provisioning` · `account-unavailable` · `unauthorized` · `feature-requires-blaze` · `network-error`
(`accountAccessState()` in `src/lib/auth/resolve-home.ts`.)

Cloud Spark flow (Phase 5J.1): signed-out → login/register → `verification-required` → `/verify-email` → verified → provisioning/onboarding/dashboard/admin/CMS **for authorized staging members** via the Next transport. Non-members (no active `stagingTesters/{uid}`) park at `/account` with `awaiting-backend-provisioning` — no role inference, no doomed provisioning flow. Storage-dependent operations stay denied with Blaze explanations.

**Phase 5J.5 additions:** `getOnboardingCatalogue` (bounded boards/gradeConfigs/streams read, Spark allowlist 81) is available through the same transports for authorized members; adult auto-provisioning runs through the existing `requestAccountProvisioning` (now requiring `adultConfirmed` for new creations, claim-converging, contributor-excluded client-side). Non-members see the "verified — awaiting approval" account state and never reach provisioning, unchanged.

**Phase 6 additions:** 14 student-learning callables (subjects/chapters/topics/resources/dashboard/progress/bookmarks/continue/activity/study; allowlist 95) run through the same transports for authorized members. Text lessons and YouTube embeds work on Spark via the Next transport; uploaded-file playback requires Storage (Blaze) and renders an honest unavailable state on Spark — emulator signed URLs only locally. No new indexes required (equality-only bounded queries).

## Fail-closed unlock rules (Blaze later)

`functions`/`storage` become true in cloud **only** when the corresponding `NEXT_PUBLIC_FIREBASE_*_DEPLOYED=true` env flag is set by the deploy runbook after verification. Emulator mode is the only automatic true. Wrong project, mixed emulator flags, or missing config throw configuration errors before any network call.
