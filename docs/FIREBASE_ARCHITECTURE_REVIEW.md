# Firebase Architecture Review — Phase 5B.1A (2026-12-12)

Read-only review. No cloud resource was created, modified or billed; no deployment was performed.
This document compares four ways to run the current emulator-first system against the project's
security, cost and future-Flutter constraints. It does not advance the roadmap.

## 1. Current architecture (baseline)

- **Frontend:** Next.js 16 on port 3001, browser Firebase SDK (Auth, Firestore, Functions, Storage).
- **Backend logic:** Firebase callables in `functions/`, all emulator-guarded, all
  server-authoritative. The app has no Next.js API routes acting as a backend.
- **Data:** Firestore with deny-by-default rules; Storage rules; synthetic seed only.
- **Modes:** `dev:local` = emulator (`demo-gyanichacha`); `dev:cloud` = Auth/Firestore only against
  `gyanichacha-913e9` (Spark), project-locked, never combined with emulator mode.
- **Persistence:** none. Emulator state is in memory and is lost on stop (KNOWN_ISSUES #5).
- **Deployment:** nothing deployed; no Blaze billing; no Admin SDK cloud credentials.

The callable layer is the security boundary for provisioning, consent, onboarding, dashboards,
admin and curriculum. Any option that removes callables without replacing that boundary weakens the
system.

## 2. Evaluation criteria

| Criterion              | What it means here |
| ---------------------- | ------------------ |
| Functional completeness | Can all implemented flows (auth, provisioning, consent, onboarding, dashboard, admin, curriculum) run? |
| Code change            | How much client/server/service code must change? |
| Credentials / IAM      | What secrets/roles are required, and where do they live? |
| Security               | Server authority, rules, App Check, least privilege, blast radius, child privacy |
| Complexity / ops       | Setup, maintenance, debugging, backup/restore, onboarding of a new developer |
| Cost                   | Current and likely monthly cost, including billing requirements |
| Resources              | Local disk, cloud services, quotas |
| Flutter fit            | Compatibility with a future Flutter learner/parent app |
| Reversibility          | How easily can the team return to the current safe baseline? |

## 3. Option A — Persist emulator data (recommended now)

**What changes:** add `--import` / `--export-on-exit`/`emulators:export` around the existing
emulator suite, store data outside Git at `D:\GyaniChacha\emulator-data`, add a guarded launcher and
snapshot/restore workflow. No application code, rules or callables change.

- **Functional completeness:** full current system; state survives restarts; bootstrap/admin data
  persists.
- **Code change:** none to the app; one dev script + docs (planned in `STABILIZATION_PLAN.md`).
- **Credentials/IAM:** none. Emulator Admin SDK uses loopback env vars; no service account.
- **Security:** strongest development posture. Synthetic data only; no cloud reachability; no
  production keys. Export files contain emulator password hashes/tokens — treat them as sensitive and
  never commit/share them.
- **Complexity:** low. Main risks are partial exports, port conflicts, and developers forgetting to
  stop/start the persistent suite before tests.
- **Cost:** ₹0. Local disk only (tens of MB; D: has ≈36.5 GB free).
- **Resources:** existing Java/Node/CLI requirements; no cloud quota.
- **Flutter fit:** good for development. Flutter can connect to the same Auth/Firestore/Functions
  emulators (host configuration), so seeded identities and consent data can be shared during local
  cross-platform testing.
- **Reversibility:** trivial (`--import` is optional; delete/ignore the data directory).
- **Verdict:** **do this first.** It fixes the Super Admin loss and makes every other investigation
  reproducible.

## 4. Option B — Real Auth/Firestore + a local Next backend on Spark

**What changes:** browser talks to the live Spark project for Auth/Firestore; the Next.js server
(developer machine) uses Admin SDK credentials to perform trusted writes through API routes; rules
are deployed for client reads. This is not the current callable architecture.

- **Functional completeness:** **partial.** Auth and Firestore work. `httpsCallable` has no
  deployed Functions target, so provisioning, onboarding, dashboards, admin and curriculum callables
  fail unless every one is reimplemented as a Next API route. Storage/Functions on Spark are not a
  supported production path.
- **Code change:** **high.** New API layer, ID-token verification, CORS/CSRF handling, error
  mapping, service wrappers, tests; the callable contracts, emulator integration tests and Flutter
  expectations diverge.
- **Credentials/IAM:** Firebase web config (public) plus a service-account/ADC credential on the
  developer machine (`datastore.user`, Firebase Admin). Must never be `NEXT_PUBLIC_*`, never
  committed, and must be rotated if leaked.
- **Security:** rules become the client boundary; the local Next server becomes a privileged
  backend reachable only on the dev machine/LAN. No App Check enforcement, no managed rate limits,
  no audit/monitoring parity. Real data would be at risk if used beyond synthetic accounts.
- **Complexity:** medium-high (two backends, two authorization paths).
- **Cost:** Spark ₹0 for Auth/Firestore within quotas; billing may still be required for Storage.
  **No cost advantage over C once engineering time is counted.**
- **Resources:** cloud quotas for Auth/Firestore; local server must stay running for any flow that
  needs trusted writes.
- **Flutter fit:** **poor as a shared backend.** A phone cannot reliably reach a developer laptop
  (LAN/firewall/TLS), and Flutter would need a custom REST client for the Next API rather than
  Firebase callables. Useful only as a same-machine connectivity experiment.
- **Reversibility:** medium (deployed rules and real data remain).
- **Verdict:** keep only as a **narrow, read-only cloud-data validation spike** (confirm rules and
  queries against `gyanichacha-913e9` with synthetic accounts). Do not adopt as the app backend.

## 5. Option C — Deploy the existing Functions to Blaze (production-shaped path)

**What changes:** enable Blaze with budget alerts; deploy Firestore rules/indexes, Storage rules and
the existing callables; enable Auth providers; configure App Check; provide ADC/IAM; add monitoring,
rate limiting and a session-revocation/cache design.

- **Functional completeness:** **full**, including Storage and multi-device/remote testing. The
  current callable contracts remain valid.
- **Code change:** minimal application change (production env, remove/disable synthetic-only
  callables, observability, security hardening). Most work is infrastructure and review.
- **Credentials/IAM:** deploy credentials/CI; runtime service account with least privilege; Secret
  Manager for future payment/AI keys; no secrets in the client.
- **Security:** the intended production boundary. Admin SDK bypasses rules, so callable
  authorization (already implemented and tested), App Check enforcement, rate limiting, audit
  retention and monitoring become mandatory. `syntheticVerifyGuardian` must be removed or
  hard-disabled for cloud builds (the existing emulator guard is a second line of defence).
- **Complexity:** medium-high, but it is the only option that exercises the real architecture.
- **Cost:** Blaze pay-as-you-go with a free-tier allowance; Functions/Cloud Build/Artifact
  Registry/Firestore reads/egress can generate charges. Requires owner approval, budget alerts and a
  cost cap. Small synthetic testing should stay near zero, but "free" is not guaranteed.
- **Resources:** cloud functions, rules/indexes, App Check, logging/monitoring, backups.
- **Flutter fit:** **best.** Flutter uses the same Firebase Auth/Firestore/Functions/Storage SDKs and
  callable contracts; App Check and rules apply consistently; emulator parity is preserved for
  local development.
- **Reversibility:** medium (billing and deployed resources; rollback is redeploy of prior
  rules/functions).
- **Verdict:** the **only recommended path to real users / remote testing**, gated on explicit owner
  approval of Blaze, security review, and removal of synthetic flows.

## 6. Option D — External free-tier backend

**What changes:** replace Firebase Auth/Firestore/Functions with an external provider (managed
Postgres + auth + serverless functions, or similar). The Next/Flutter clients move to REST/SDK
calls; provisioning, consent and admin logic are reimplemented.

- **Functional completeness:** requires a full rewrite; no Firebase emulator parity.
- **Code change:** **very high** (auth client, session model, data layer, rules→RLS/authorization,
  tests, migration).
- **Credentials/IAM:** provider-specific DB/service keys, JWT/session secrets, rotation and secure
  storage on device/server.
- **Security:** full control, but every authorization and child-privacy control must be re-audited.
  Free tiers often have weaker audit/monitoring/backup guarantees.
- **Complexity:** highest.
- **Cost:** can start at ₹0, but free tiers sleep/throttle/limit connections and change terms;
  engineering and migration cost dominates.
- **Resources:** external DB/functions; data residency and privacy review required.
- **Flutter fit:** workable via REST but loses Firebase SDK ergonomics, offline support, App Check,
  emulator tooling and the existing callable contracts.
- **Reversibility:** low.
- **Verdict:** **not recommended** without a demonstrated capability/cost mismatch. No such
  mismatch exists today.

## 7. Comparison

| Criterion              | A. Emulator persistence | B. Cloud data + local Next | C. Blaze Functions | D. External backend |
| ---------------------- | ----------------------- | -------------------------- | ------------------ | ------------------- |
| All current flows work | ✓                       | ✗ without rewrite          | ✓                  | ✗ without rewrite   |
| App code change        | None                    | High                       | Low                | Very high           |
| Credentials required   | None                    | Service account (local)    | ADC/IAM + secrets  | Provider secrets    |
| Security posture       | Strong local            | Weak/experimental          | Production-capable | Re-audit required   |
| Complexity             | Low                     | Medium-high                | Medium-high        | Very high           |
| Cost now               | ₹0                      | ₹0–low + engineering       | Blaze (metered)    | ₹0–low + engineering|
| Flutter fit            | Dev parity              | Poor                       | Best               | REST only           |
| Recommended            | **Now**                 | Spike only                 | **When approved**  | No                  |

## 8. Recommendation

1. **Adopt A now** as a stabilization task: persistent emulator data, guarded launcher, snapshots,
   isolated tests, corruption handling. This directly addresses the Super Admin failure and removes
   the need for destructive reseeding.
2. **Keep B out of the product path.** If cloud data validation is needed, run a time-boxed,
   read-only spike with synthetic accounts and no privileged writes; never mix emulator identities
   with cloud Firestore.
3. **Plan C for the first approved remote/multi-device milestone.** Reuse the existing callables;
   do not rewrite the backend. Prerequisites: Blaze approval + budget alerts, rules/index deployment,
   App Check, ADC/least-privilege IAM, removal of synthetic verification, session revocation and
   legal/privacy review.
4. **Reject D** unless a future requirement (e.g., a hard provider constraint) makes Firebase
   unsuitable; the migration and re-audit cost is not justified today.

## 9. Flutter-specific notes

- The future Flutter app should target the **same Firebase project and callable contracts**
  (Option C), with Auth, Firestore, Functions and Storage. Use the Flutter emulator connectors
  (`useAuthEmulator`, `useFirestoreEmulator`, `useFunctionsEmulator`, Storage emulator) for local
  development so seeded synthetic identities and consent states are shared.
- Option A is fully compatible: persistence is a dev-tooling concern and does not change SDK usage.
- Option B would force a Flutter REST client for trusted writes and would only work on the same
  machine/LAN; it is not a viable shared backend.
- Option D would require a new auth/session model and reimplementation of consent and admin
  authorization in Flutter and the provider; not recommended.
- The admin console is expected to remain web (Next.js); Flutter is for learner/parent experiences.
  This does not change the recommendation.

## 10. Security requirements common to all future options

- Never trust client roles, XP, coins, scores, entitlements, consent or payment state.
- Keep answer keys, Admin credentials, payment secrets and AI keys server-only.
- Enforce App Check before real traffic; monitor first, then enforce.
- Remove/disable synthetic verification and emulator-only callables in cloud builds.
- Use least-privilege IAM, Secret Manager and rotation; no service-account JSON in Git or the client.
- Keep legal/privacy review as a launch blocker for real child data and guardian verification.

## 11. Owner decisions required

1. Approve persistent emulator storage at `D:\GyaniChacha\emulator-data` (no Git commits).
2. Confirm that no cloud deployment/billing is approved yet (recommended until stabilization ends).
3. Choose whether a read-only cloud-data spike (Option B) is wanted; if yes, define its time box and
   synthetic-only rules.
4. When remote testing becomes necessary, approve Option C prerequisites (Blaze, budget alerts,
   App Check, ADC/IAM, synthetic-flow removal).
5. Reaffirm that the Flutter app will use Firebase directly (Option C shape) rather than a custom
   Next API.
