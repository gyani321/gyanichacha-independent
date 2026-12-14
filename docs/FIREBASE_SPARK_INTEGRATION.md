# Firebase Spark Integration — Phase 5J (real project, no billing)

**Project:** `gyanichacha-913e9` (#976320644909) · **Web app:** `1:976320644909:web:baa10374184c15165cb5a4` ·
**Firestore:** `(default)`, STANDARD/FIRESTORE_NATIVE, **asia-south1** · **Plan:** Spark (owner postponed Blaze due to the ₹3,000 prepayment)

This document records what is **actually connected**, what is **code-prepared**, and what still needs **owner Console action**. Nothing here claims a cloud test passed on mocked responses.

## Startup (daily)

```bash
# Local emulator (default, full CMS) — terminal 1, then:
npm run firebase:emulators
npm run dev:local        # http://localhost:3001, demo-gyanichacha only

# Real Spark (Auth + Firestore client only; needs NO emulators running):
npm run dev:cloud        # http://localhost:3001, gyanichacha-913e9
```

Never run both dev modes at once. `dev:cloud` fails closed without a valid git-ignored `.env.cloud.local` (template `.env.cloud.example`); it never falls back to emulators, and emulator mode never accepts cloud flags (`scripts/dev-mode.mjs`, `src/lib/firebase/{emulators,config}.ts`).

Connectivity probe (read-only, one bounded unauthenticated read, no writes/sign-ins):

```bash
npm run cloud:verify
```

**Verified 2026-12-13:** `{"outcome":"permission-denied"}` — the real project is reachable with zero emulator connections; current remote rules deny the unauthenticated `boards` read. That is the expected pre-rules-deployment result, not a connectivity failure. CLI also confirms: default database present, **remote indexes = []**, web sdkconfig matches the existing `.env.cloud.local`. Remote **rules and existing collections could not be listed** (no `firestore:rules:list` CLI command; no Admin credentials configured) — owner Console check required (below).

## Environment isolation guarantees

| Guard | Behaviour |
|---|---|
| Mode resolution | Exactly one of emulator / cloud-dev / cloud; conflicting flags throw. |
| Project locks | Emulator → `demo-gyanichacha` only; cloud-dev + staging → `gyanichacha-913e9` only; production must differ from staging. |
| Emulator in staging/prod | Rejected in client config and Functions runtime. |
| Test scripts | `test:firebase` is pinned `--project demo-gyanichacha` (isolated suite); seed/reset/admin emulator scripts refuse live projects; cloud tools (`cloud:reference:init`, `admin:bootstrap:cloud`) reject emulator host env vars and non-allowlisted projects. |
| Capability flags | `NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED` / `_STORAGE_DEPLOYED` default false (fail closed). |

## Real Auth on Spark (code-complete; Console steps pending owner)

Email/password, Google, forgot-password/reset, resend/refresh verification, remember-me persistence and logout all use the real Firebase Auth client in cloud mode (`src/services/auth/auth-service.ts` no longer refuses non-emulator modes). Registration remains gated in the UI by the adult/parent self-declaration — **that declaration is not proof of age or identity**, and client gating cannot stop direct Auth API sign-ups if providers are enabled. Cloud testing stays restricted to approved adult identities; public child registration stays closed.

**Owner Console steps (Authentication → Sign-in method, project `gyanichacha-913e9`):**

1. Enable **Email/Password**; turn verification-email sending on (default). Confirm the authorized-domain list includes `localhost`.
2. Enable **Google** with the project's default Web client; ensure the OAuth consent screen is configured; add `http://localhost:3001` origins as prompted.
3. Keep every other provider off. Review Authentication → Settings: disable account-enumeration protection *only* if understood (default-on is safer; registration revealing existing emails is Firebase-inherent — see KNOWN_ISSUES).
4. Do **not** enable phone/SMS, anonymous, or custom providers in this phase.
5. After any provider change, restart `npm run dev:cloud` and run the manual battery in `PHASE_05J_REPORT.md` (Task 13). No agent-run account creation or email sending was performed in Phase 5J.

## Firestore on Spark

- Reviewed local rules (`firestore.rules`) are **not deployed**. Remote rules are unknown via CLI (see above) and currently deny the unauthenticated probe. Deploying rules/indexes requires showing the exact diff and explicit owner approval — never test-mode (`allow read, write: if true`).
- Authorized reads/writes will work only where deployed rules allow them. The app distinguishes in diagnostics: initialized / authorized-read-ok / permission-denied / unavailable / config-error.
- **Reference-data initializer (dry-run default, not executed):** `npm run cloud:reference:init` validates and prints the 18-record curated plan (`scripts/data/cloud-reference-manifest.json`: boards, gradeConfigs, streams, subjects, draft curricula mappings — no users/learners/consent/content/keys). `--apply` requires `--project gyanichacha-913e9 --confirm gyanichacha-913e9`, ADC credentials, rejects emulator env, pre-reads everything, and aborts on any conflict (create-only, idempotent, ≤50 writes). The full emulator database is never imported.

## Capability matrix

See `docs/FIREBASE_CAPABILITY_MATRIX.md`. **Phase 5J.1 update:** Spark now also runs a trusted Next.js API backend (`/api/backend/<callable>`) that verifies ID tokens with Admin SDK and invokes the same canonical handlers — dashboards, provisioning, admin and storage-independent CMS work for authorized staging members on real Firestore, with no emulators and no Cloud Functions. Storage-dependent uploads remain Blaze-only. Credential setup: `docs/CLOUD_ADMIN_SDK_SETUP.md` (ADC login required; verified missing on this workstation 2026-12-13).

## App Check (prepared, not enforced)

Web provider = **reCAPTCHA Enterprise** (10,000 assessments/month no-cost on Spark per official quotas; score levels restricted on Spark). Configuration is environment-aware: site key only via `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY`; the debug provider flag works only in `development` builds (never staging/production, hardened Phase 5J). Enforcement stays off until valid token evidence + owner approval. App Check never replaces Auth/rules/server authorization.

## Other free services (evaluated, none integrated)

| Service | Decision |
|---|---|
| Firebase Hosting | Not integrated. The app is a Next.js server app; static hosting would need a rewrite. Localhost remains the cloud-testing frontend. |
| Remote Config | Not integrated — no current requirement; config stays in typed `src/config`. |
| Cloud Messaging (FCM) | Not integrated — no push requirement yet; child-safe defaults would need their own phase. |
| Realtime Database | Not integrated — Firestore is the single database; no duplicate realtime store. |
| Analytics | Never initialized (measurementId preserved only), pending privacy review. |

## Cloud Storage preparation (no bucket created)

Phase 5 CMS upload architecture (private paths, contributor ownership, curriculum scopes, size/type limits, upload intents, immutable published revisions) is preserved in code/docs (`CONTENT_UPLOAD_ARCHITECTURE.md`). For the future Blaze bucket: uploads land in quarantine paths, validation binds evidence to the exact object generation, and publication requires a **real, independently verified malware scan** — no fake always-clean scanner will be shipped. Until scanning infrastructure exists, protected cloud uploads stay ineligible for publication. Storage remains unavailable on Spark (`capabilities.storage=false`).

## Status labels

- **Cloud-verified (2026-12-13):** project/database/web-app identity (CLI read-only), no remote indexes, unauthenticated Firestore reachability classification (`permission-denied`), local dry-runs of both cloud tools.
- **Locally verified:** capability matrix, resolver Spark states, gate predicate, manifest/guards (unit tests); emulator behaviour unchanged (targeted integration + build — see report).
- **Pending owner:** Console provider enablement + manual auth battery (Task 13), rules inspection/deployment approval, reference-data apply approval, ADC credentials.
- **Blocked on Blaze:** Functions deployment, Storage, CMS/cloud provisioning, App Check enforcement at scale.
