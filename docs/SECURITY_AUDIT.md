# Security Audit — Phase 4B.6 (2026-12-11)

Scope: authentication, callable Functions, Firestore rules/indexes, consent lifecycle,
environment isolation, dependencies and HTTP headers. Method: code review + emulator
integration/rules tests + browser drives. **No cloud resources were changed; no rules or
functions were deployed.** Findings are classified and marked: Fixed / Implemented+tested /
Deferred production control / Unverified cloud behavior.

## Summary

No critical or high-severity defects were found in the implemented (emulator) system.
Two verified issues were fixed during the audit (F-01, F-02). Remaining items are
production-launch controls that are explicitly out of scope until owner-approved deployment.

| ID   | Severity | Finding                                                                                                                                                                                                        | Status                                                                                                                                                                                           |
| ---- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F-01 | Medium   | No security headers/CSP served by the app                                                                                                                                                                      | **Fixed** — env-aware CSP + nosniff/Referrer/frame/permissions/HSTS(prod) in `next.config.ts`; verified by browser drives (Google popup needed `apis.google.com` script/frame allowances, added) |
| F-02 | Low      | `users`/`studentProfiles` client self-create rules let a client mint account/profile docs bypassing server provisioning invariants (only `student` role, zeroed economy — no privilege gain)                   | **Fixed** — create rules now deny; regression test added; server callables (Admin bypass) remain the only creation path                                                                          |
| F-03 | Low      | Registration reveals existing-email accounts (`email-already-in-use`)                                                                                                                                          | Accepted/documented — inherent Firebase behavior; login/reset stay anti-enumeration                                                                                                              |
| F-04 | Low      | `getGuardianDashboard` reads are non-transactional (display-only inconsistency window if consent flips mid-read)                                                                                               | Accepted — all writes recheck inside transactions; documented in `DASHBOARD_ARCHITECTURE.md`                                                                                                     |
| F-05 | Info     | Dev-tree dependency advisories (13 moderate, 1 high) all via `firebase-tools` transitives (`uuid`, `gaxios`, `tar`, `glob`, `@opentelemetry/core`); fixes require breaking downgrade (`npm audit fix --force`) | **Not applied** per instructions; production audits clean (root `--omit=dev`: 0, Functions: 0)                                                                                                   |
| F-06 | Info     | Hydration console warnings in dev (browser-extension style attribute injection seen in logs)                                                                                                                   | Not an app defect; no app code mutates those attributes                                                                                                                                          |

## 1. Authentication review

- Email/password, Google popup, verification (60s resend cooldown), generic reset,
  remember-me persistence (`browserLocal` vs `browserSession`), logout, account switching:
  implemented and browser-verified (auth drive 15/15 under the new CSP).
- Enumeration: login collapses credential failures; reset resolves generically
  (verified: unknown email returns 400 server-side but UI shows the same confirmation).
- Redirect safety: all post-auth navigations are fixed paths; no user-controlled redirect
  targets exist. `learnerId` query values are treated as untrusted IDs and authorized
  server-side (`forbidden` for other learners/parents).
- Disabled accounts: dashboard/provisioning callables require `accountStatus: active`;
  Auth-disabled users fail token refresh client-side → provider error → login redirect.
- Cloud restrictions: credential operations refuse outside emulator mode (verified live
  in cloud-dev under CSP). **Limitation:** client-side refusal cannot stop direct Firebase
  Auth API sign-ups if cloud providers are enabled — launch requires provider review,
  App Check enforcement and server provisioning controls (F-03/§9 of plan).

## 2. Backend authorization audit

All callables (provisioning, guardian/consent, onboarding, dashboard) verified:

- `requireAuthenticated` + verified-email + provisioned-active checks on every operation;
  role from the server `users` document, never client claims alone.
- Strict zod schemas (`.strict()`) reject privilege fields (`role`, XP, consent flags).
- Ownership/link checks: adults own-profile only; guardians only own linked learners.
- Consent: transitions and onboarding/dashboard writes read link+consent+profile inside
  Firestore transactions (no TOCTOU on writes); expiry computed server-side from `expiresAt`.
- Idempotency: provisioning by UID, learner creation by deterministic ID, onboarding
  completion returns `alreadyCompleted` without changes.
- Admin SDK use is confined to `functions/src/modules/accounts/*` with per-call checks;
  no client-trusted IDs, roles or consent states anywhere (grep-verified call sites).

## 3. Firestore rules & indexes audit

- Deny-by-default confirmed (`match /{document=**}` deny; every collection explicit).
- Privileged collections (`xpEvents`, `coinTransactions`, `attempts`, `progress`,
  `entitlements`, `subscriptions`, `rewardRedemptions`, `auditLogs`, `questionKeys`):
  client writes denied; reads owner-scoped (attempts/progress also linked-parent with
  granted consent / assigned teacher). `questionKeys` denied to everyone including admins.
- `users`/`studentProfiles`: owner reads, presentation-field-only updates; creates now
  server-only (F-02 fix). `parentLinks`/`consents`: involved-party reads, server writes only.
- `hasActiveParentLink` requires parent claim + active link + granted unexpired consent.
- Indexes reviewed: query-shaped only; nothing deployed. Seed records cannot authorize
  unrelated users (rules tests use fresh UIDs/claims; forged-link and cross-parent cases deny).

## 4. Consent lifecycle & isolation

Verified end-to-end (integration + browser): pending → synthetic verify → grant → authorized;
decline/withdraw/expire → denied on callables, dashboard and direct reads. Withdrawal during
active dashboard use blocks on refetch (focus/switch/save) and clears displayed learner data;
in-flight responses are sequence/cancellation-guarded so stale responses cannot repopulate a
switched/blocked learner. Multi-tab: Firebase auth state syncs across tabs; dashboard focus
refetch covers consent changes in another tab. **Not claimed:** recall of already-viewed/
downloaded data, instant cross-device revocation, or refresh-token revocation (production
controls — see `CLOUD_DEPLOYMENT_PLAN.md`). Withdrawing one learner's consent does not revoke
the parent's account or other learners' links (per-link revocation only).

## 5. Privacy & child safety

- Real minor registration disabled; guardian-managed profiles are synthetic fixtures.
- Synthetic verification is backend-gated to the demo emulator and refuses live projects
  (unit-tested guard). It accepts no client “verified” flag and is not legal consent.
- No DOB/ID documents/child data collected anywhere; onboarding collects only config choices.
- Analytics: no `firebase/analytics` import anywhere (grep-verified); measurementId inert.
- Sensitive data in logs: Functions log only verification metadata; client errors are
  category-mapped (no raw Firebase messages, tokens or emails in UI errors).

## 6. Environment isolation

- Emulator default intact; cloud-dev explicit + project-locked; conflicting flags rejected.
- Seed/reset refuse cloud targets (demo+loopback guard + cloud-dev refusal test).
- Production build cannot use emulator workflows: emulator mode requires
  `APP_ENV=development` and demo project (config asserts); diagnostics 404 in prod (verified).
- Storage/Functions deferred in cloud-dev (accessors throw); no credentials in repo
  (`.env*` ignored; web config only in git-ignored `.env.cloud.local`).

## 7. Dependencies

- `npm audit --omit=dev` (root): **0 vulnerabilities**. Functions: **0**.
- Full audit: 14 findings (13 moderate, 1 high) — all transitive via dev-only
  `firebase-tools` (uuid/gaxios/tar/glob/@opentelemetry/core). The only offered fix is a
  breaking downgrade (`--force`), deliberately not applied. Revisit when firebase-tools
  releases patched transitives; production runtime is unaffected.

## 8. Verdict

Phase 4 local development is acceptable to continue. **Production remains blocked** on:
cloud deployment approvals, real guardian verification + legal review, App Check, Admin
credentials (ADC), session-revocation/cache design, and provider enablement review.
See `docs/CLOUD_DEPLOYMENT_PLAN.md`.
