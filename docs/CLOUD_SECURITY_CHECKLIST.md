# Cloud Security Checklist — Phase 5B.1F (staging readiness)

**Status:** Prepared. Nothing here was enabled remotely. Items marked **[Console]** need owner
action in the Firebase/Google Console during the approved deploy phase.

## 1. Authorization model (unchanged, verified locally)

- Privileged operations are **callable-only** (ADR-034): Firestore/Storage rules stay
  deny-by-default; the legacy `isAdmin()` claim in rules is untouched. Callables re-read the
  stored `users/{uid}` role/status and enforce the permission matrix on every request.
- No client-supplied role/claim/score/consent value is trusted; navigation filtering is UX only.
- Integration evidence: 94/94 tests incl. student/parent denial, forged-role rejection,
  consent gates, cross-learner isolation.

## 2. Minor safety & cloud restrictions (hard gates)

Verified in code (`functions/src/config/env.ts`, `provisioning.ts`):

- `syntheticVerifyGuardian` and the whole accounts domain require
  `isSyntheticEmulatorEnvironment()` = demo project **and** emulator signal. On
  `gyanichacha-913e9` they refuse — verified by unit tests (`cloud-env.test.ts`) and by design
  in every accounts callable. **Keep this until a reviewed split lands.**
- No real child registration exists in the app (minors only via guardian-managed profiles);
  no child PII is collected in staging scope. Eligibility gate is a self-declaration for
  synthetic test accounts, explicitly not age proof.
- Analytics is never initialized (`measurementId` preserved in config but unused); no ads/
  tracking SDKs exist. Keep it that way for staging.

**Before any real-child or public launch (separate legal/privacy decisions, not this phase):**
real guardian verification method, consent notice versioning + records retention, data-deletion
and export rights, session revocation on consent withdrawal/disablement, App Check enforcement,
abuse/rate-limit review, India DPDP/child-data legal review. Cloud staging in 5B.1F terms means:
**adult testers only, curated reference data, no minor accounts.**

## 3. App Check strategy

Current state: client foundation exists (`src/lib/firebase/app-check.ts`, reCAPTCHA Enterprise
provider when a site key is configured; no-op in emulator/without key; debug token only outside
production and never committed). All callables currently use `enforceAppCheck: false` — correct
for emulator and for monitor-first staging.

Staged rollout **[Console + deploy phase]**:

1. Register the web app in App Check (reCAPTCHA Enterprise; evaluate its quota/cost page first).
   Future Flutter: Play/App Attest providers per platform — design now, provision later.
2. Ship staging web build with the site key; enforcement **off** (monitor mode); watch valid/
   invalid token ratios in Console for ≥1 week of real tester traffic.
3. Enable enforcement per callable group (start: admin + curriculum writes), keeping
   `healthCheck` non-enforced (or IP-restricted) for probes.
4. Never enable the debug provider in a public build; debug tokens stay local-only, git-ignored.
5. Keep Auth + role checks independent: App Check is abuse control, not authentication.

Log semantics: `app:MISSING` = no App Check token presented (normal in emulator/localhost
without a site key); `auth:VALID` = ID token verified. In staging, persistent `app:MISSING`
from the real web build means App Check was not initialized there — investigate before enforcing.

## 4. Cloud administrator bootstrap — design (NOT implemented, no cloud admin created)

Separate future process (`admin:bootstrap:cloud`), deliberately distinct from the emulator CLI:

- **Explicit target:** `--project` must be exactly `gyanichacha-913e9` (staging) in this phase’s
  design; production ID rejected until a production project exists and is separately approved.
  No default-alias reliance.
- **Identity:** target must already exist in cloud Auth with **verified** email (registered via
  the real flows); bootstrap never creates accounts and never promotes the first registrant
  automatically. No hardcoded emails/passwords anywhere.
- **Credentials:** Application Default Credentials (owner’s `gcloud auth application-default
login` or a scoped service account) — never a committed service-account key, never client-side.
  Least-privilege IAM for the operator identity (Firebase Admin/Data-plane roles scoped by owner).
- **Dry-run first:** prints intended writes (doc + claim + audit preview) and requires typed
  confirmation (`--confirm-project gyanichacha-913e9`) before mutating.
- **Idempotent + audited:** re-running reapplies the same role; writes `admin_bootstrapped`
  audit entry with actor, mode=`cloud-bootstrap`, dry-run flag; refuses learner/parent-shaped
  profiles and non-active accounts (mirror emulator safeguards).
- **Claim safety:** sets role claim via Admin SDK, then re-reads the user to verify; instructs
  sign-out/sign-in refresh. Rejects emulator-issued tokens (non-cloud project in token/aud mismatch).
- **Preconditions:** owner approval recorded; Blaze/billing safeguards already in place;
  run only from a trusted operator machine; evidence (output) stored outside Git.

## 5. Pre-deploy security checklist

- [ ] Rules/indexes diff reviewed (no widening vs emulator-tested files).
- [ ] Accounts-domain gate split reviewed (synthetic fixture stays emulator-only; unit tests updated).
- [ ] Region changed to asia-south1 + per-group resource options (inventory doc).
- [ ] `enforceAppCheck` still false at first deploy; monitoring dashboard bookmarked.
- [ ] No demo/synthetic data in staging seed (curated reference data only — no auth identities,
      password hashes, claims, learner profiles, or consent records from emulator exports).
- [ ] Budget alerts live (§cost doc); max-instances caps in code.
- [ ] Rollback artifacts saved (prior rules/functions versions) — see `CLOUD_ROLLBACK_PLAN.md`.
- [ ] Secrets audit: only `NEXT_PUBLIC_*` web values in staging build env; Admin credentials via
      ADC only; `.env.cloud.local` never committed.

## 6. Storage readiness notes (no bucket in this phase)

Current app needs **no live Storage**: uploads are denied by rules, cloud-dev defers Storage.
Future layout when content work is approved (separate phase): `curriculum/{boardId}/{curriculumId}/…`
public-read published assets only after publishing workflow exists; private paths stay denied by
default; video via external references/metadata first (egress-heavy bytes last). Blaze +
regional pricing in cost doc; `*.firebasestorage.app` quotas only apply in listed US regions —
confirm bucket region/pricing at provisioning time.
