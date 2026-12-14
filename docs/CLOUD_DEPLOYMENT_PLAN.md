# Cloud Deployment Plan — Phase 4B.6 (no deployment performed)

**Status:** Plan only, updated by Phase 5B.1F readiness (2026-12-12). Nothing is deployed to
`gyanichacha-913e9`; Spark plan unchanged; no Blaze billing enabled. Recommendation: **preserve
the current architecture** (Next.js + Firebase Auth/Firestore/Functions) unless a demonstrated
need emerges. Detailed staging sequence: `docs/CLOUD_DEPLOYMENT_RUNBOOK.md`; inventory:
`docs/CLOUD_FUNCTIONS_INVENTORY.md`; costs: `docs/FIREBASE_COST_ESTIMATE.md`.

**5B.1F verified preflight (read-only CLI):** owner login; sole project `gyanichacha-913e9`;
one WEB app; Firestore `(default)` STANDARD in asia-south1 (`freeTier: true`); `functions:list`
failed via CLI (none verified deployed). Key blocker found: the accounts-domain callables
(provisioning/consent/onboarding/dashboard) are emulator-gated and refuse in cloud — a reviewed
gate split (synthetic fixture stays emulator-only) must precede any deploy. Functions region
should move `us-central1` → `asia-south1` to match Firestore.

## Options compared

### A. Continue emulator-first on Spark (current)

- **Infra:** none added. Auth + Firestore cloud-dev connections only; no deployed functions.
- **Cost:** Spark free tier; no billing. Local emulator development is free.
- **Security:** strongest current posture — synthetic flows cannot reach live data; cloud
  reads permission-denied (no rules deployed). No real users possible through the app.
- **Credentials:** none required beyond CLI login (not Admin credentials).
- **App changes:** none. **Complexity:** lowest. **Limit:** no real users/preview sharing.

### B. Deploy existing Firebase Functions to the cloud project (requires Blaze approval)

- **Infra:** enable Blaze on `gyanichacha-913e9`; deploy `functions/` (provisioning,
  consent, onboarding, dashboard callables), Firestore rules + indexes; enable Auth
  providers (email/password, Google) after review; App Check provider; ADC for Admin SDK.
- **Cost:** Blaze pay-as-you-go (invocations, egress, Firestore reads/writes beyond free
  tier, possible Storage). Needs budget alerts before enabling.
- **Security:** Admin SDK bypasses rules → callable authorization (already implemented and
  tested) becomes the production boundary; App Check + rate limits + monitoring become
  mandatory. Synthetic-verification callable must be **removed or hard-disabled** before
  any cloud deployment (backend guard already refuses non-demo projects — keep and test).
- **Credentials:** ADC service account (created in Google Cloud console, never committed)
  or workload identity; secret manager for any future keys.
- **App changes:** minimal — env switch to production mode, remove emulator guards only
  after owner approval, add monitoring/error reporting.
- **Complexity:** medium. **Recommended path when real users are approved.**

### C. Separately reviewed trusted external backend

- **Infra:** new server stack (e.g. managed Node/Python service + owned database), custom
  auth/session handling, migration of provisioning/consent logic.
- **Cost:** hosting + engineering/maintenance; likely higher at small scale.
- **Security:** full control, but all authz/consent logic must be reimplemented and
  re-audited; loses Firebase emulator parity.
- **Credentials:** new secret management + rotation burden.
- **App changes:** major (auth client, callables → API layer, data migration).
- **Complexity:** highest. **Not recommended** without a demonstrated mismatch.

## Recommended sequence (Option B, when approved)

1. **Owner approvals:** Blaze enablement with budget alerts; provider enablement (email/Google);
   production region confirmation; legal review of guardian verification + consent notices.
2. **Pre-deploy:** remove/disable `syntheticVerifyGuardian` for cloud builds (keep backend
   guard + add deploy-time check); finalize consent notice versioning; session-revocation
   (`revokeRefreshTokens`) on withdrawal/disablement; cache-purge guidance.
3. **Deploy order:** Firestore rules → indexes → Functions → verify with synthetic adult test
   accounts only → App Check (monitor → enforce).
4. **Testing:** adult-only controlled cohort first (no minors) against staging-like settings;
   re-run full integration suite against the deployed functions with test accounts;
   delete test accounts afterwards.
5. **Monitoring:** Firebase Crashlytics/Cloud Monitoring, budget alerts, auth abuse alerts,
   audit-log review cadence, incident rollback (redeploy previous functions/rules snapshot;
   rules rollback is a redeploy of the prior file).
6. **Guardian/minor launch:** only after reviewed verification method + privacy review;
   separate go/no-go decision.

## Explicitly not done in Phase 4B.6

No deployment, no Blaze, no provider enablement, no real accounts/emails, no Analytics,
no rule/index pushes. Read-only cloud checks only (config + database listing, 4B.1).

## Git/GitHub (post-phase owner action)

A local Git repository from Phase 1 exists with **no remote**; Phase 4B.6 made no commits
or pushes per owner direction. Recommended owner setup after this phase: review
`git status`, confirm `.gitignore` (env/credentials/caches/logs/emulator exports excluded —
verified in audit §1), create a **private** GitHub repository, add it as `origin`, and make
the first commit only after secret-scan review. Never commit `.env.local` /
`.env.cloud.local`, service-account keys, or emulator exports.
