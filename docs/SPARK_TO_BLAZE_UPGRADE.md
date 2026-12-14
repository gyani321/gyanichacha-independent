# Spark → Blaze Upgrade Procedure (prepared Phase 5J, execute only with owner approval)

Goal: when the owner later approves Blaze (billing account + ₹3,000 prepayment decision), the existing complete CMS deploys without an architecture rewrite. **Nothing below was executed in Phase 5J.**

## Prerequisites (owner)

1. Firebase Console → project `gyanichacha-913e9` → Upgrade to Blaze (links the billing account; this is the postponed ₹3,000 step). Set a Google Cloud budget alert immediately afterwards (alerts notify; they do not auto-stop spend — also apply Cloud Run spend caps per official FAQ guidance).
2. ADC credentials for Admin SDK tooling (`gcloud auth application-default login` or Workload Identity) — never committed service-account keys.
3. Confirm Auth providers (see `FIREBASE_SPARK_INTEGRATION.md` Console steps) and read remote Firestore rules in Console → Firestore → Rules; export/screenshot the current ruleset before any change.

## Code-side preparation already done (Phase 5J + 5J.1)

**5J.1 note:** the trusted Next.js backend now serves the same handlers on Spark (staging-gated). At Blaze time the only transport change is setting `NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED=true` after deployment verification (step 6) — service interfaces and handlers are unchanged. The Next route remains as a harmless fallback path but is bypassed by the transport.

- Typed capabilities fail closed; flipping the two `*_DEPLOYED` flags (step 6) unlocks UI paths with no frontend rewrite.
- Functions region prepared to **asia-south1** everywhere (backend `setGlobalOptions`, client `FUNCTIONS_REGION`, emulator tests/scripts): Gen2, co-located with Firestore (Mumbai). Note asia-south1 is a **Tier-2 pricing** region — latency-optimal for Indian users/Firestore; us-central1 (Tier 1) is the one-constant fallback if cost ever dominates.
- Conservative resources in `setGlobalOptions`: `minInstances: 0, maxInstances: 10, memory: "256MiB", timeoutSeconds: 60`.
- Accounts gate split: ordinary callables use `assertBackendAccountAccess` (emulator, or staging-only with `GYANICHACHA_CLOUD_STAGING_ENABLED=true` **and** active `stagingTesters/{uid}` membership); `syntheticVerifyGuardian` stays emulator-only permanently. Admin/Curriculum/CMS already route through the same gate via `requireAdmin`/`assertBackendAccountAccess` plus stored-role permission checks.
- Inventory regeneration: `npm run functions:inventory` (83 callables).

## Upgrade sequence (each step owner-approved separately)

1. **Rules/indexes:** show exact diff of `firestore.rules` / `firestore.indexes.json` vs remote; deploy rules first (`firebase deploy --only firestore:rules,firestore:indexes --project gyanichacha-913e9` after approval). Re-run rules tests + `npm run cloud:verify` (authorized reference read should succeed where rules allow).
2. **Reference data:** `npm run cloud:reference:init` dry-run → owner reviews the 18 records → `--apply --project gyanichacha-913e9 --confirm gyanichacha-913e9`.
3. **Staging membership:** create `stagingTesters/{uid}` docs (server-side/Admin tooling, audited) for approved adult testers only: `{uid, status:"active", emailVerified:true, expiresAt:<timestamp>}`. Suspension = status flip; revocation = delete/expire.
4. **Cloud admin:** `npm run admin:bootstrap:cloud` dry-run → apply for the designated verified owner UID only. Verify claim + `users/{uid}` agree (`admin:doctor` is emulator-only; the cloud tool itself verifies consistency).
5. **Functions deploy:** build, then deploy only after reviewing the inventory document:
   `firebase deploy --only functions --project gyanichacha-913e9` with env `GYANICHACHA_CLOUD_STAGING_ENABLED=true`, `NEXT_PUBLIC_APP_ENV=staging`. Keep `enforceAppCheck:false` until App Check monitoring shows valid tokens.
6. **Capability flags:** set `NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED=true` (and storage later) in the staging env file; restart `dev:cloud`. Cloud hub is replaced by normal provisioning/onboarding for staging members; non-members get explicit denials.
7. **Storage:** create the default bucket only on approval; deploy `storage.rules`; wire real malware scanning (quarantine path, generation-bound evidence) **before** protected uploads can publish. Set `NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED=true` only after scan verification.
8. **Verification battery:** run Task 13 list (report §13) against staging; synthetic guardian verification must still refuse in cloud.
9. **App Check:** register reCAPTCHA Enterprise site key, monitor token validity, enforce per-service only with evidence + approval.
10. **Rollback:** `docs/CLOUD_ROLLBACK_PLAN.md` (redeploy previous functions build, revert rules, flip capability flags off).

## Cost guardrails

Blaze no-cost quotas (2M invocations/mo, 400K GB-s, 200K CPU-s, 5 GB egress) cover controlled staging; dominant risks are runaway loops and oversized instances — capped by step-0 resource settings and `maxInstances: 10`. Review Functions billing dashboard weekly during staging.
