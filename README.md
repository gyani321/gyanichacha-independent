# GyaniChacha

**Har Class Ka Smart Learning Partner**

GyaniChacha is an age-adaptive, multilingual learning platform for Indian students from
Class 1 to Class 12, with parents/guardians, teachers and administrators in supporting
roles. The first public release is scoped to CBSE Classes 6–8 Mathematics and Science in
English and Hindi. Longer-term direction includes competitive-examination programs
(JEE/NEET/foundation) as separate learning programs — documented, not implemented.

> **Status: under development — not production-ready.** The web package is
> currently version **0.12.0**. The development records describe an implemented
> bilingual web platform and a Flutter student client (Phase 12). The Phase 12
> report records a local debug Android APK and earlier Flutter unit/widget test
> results; native device acceptance, iOS verification, and release approval remain
> outstanding. These are documented prior development results, not a fresh test run.
> Use synthetic data only. Live AI providers, payments, and production distribution
> are outside this open-source contribution scope. See
> [Phase 12 report](docs/PHASE_12_REPORT.md), [security](docs/SECURITY.md),
> and [mobile release checklist](docs/MOBILE_RELEASE_CHECKLIST.md).

## Stack

- Next.js 16 (App Router) + React 19, TypeScript strict
- Tailwind CSS 4 (Turbopack), ESLint 10, Prettier 3, Vitest 5
- Firebase: Auth, Firestore, Storage rules, Cloud Functions (callables), Emulator Suite
- next-intl 4 (English/Hindi), self-hosted `@fontsource-variable/*` fonts
- Playwright-core (system Chrome) for overflow/browser checks and screenshots

## Local development

Prerequisites: Node.js ≥ 20.9 (24 used), Java 22+ for emulators.

```bash
npm install
cp .env.emulator.example .env.local   # synthetic demo values (safe default)
npm run firebase:emulators            # terminal 1 — Emulator UI http://localhost:4000
npm run firebase:seed                 # terminal 2, once per emulator session
npm run dev:local                     # terminal 3 — emulator mode, http://localhost:3001
```

Cloud-dev (explicit, project-locked Spark project, Auth+Firestore only) uses the
git-ignored `.env.cloud.local` (template: `.env.cloud.example`):

```bash
npm run dev:cloud                     # http://localhost:3001 — never run with dev:local
```

Never commit `.env.local`, `.env.cloud.local`, service-account keys or any real
credentials. Emulator data is in memory only.

## Scripts

| Command                           | Purpose                                                    |
| --------------------------------- | ---------------------------------------------------------- |
| `npm run dev:local`               | Dev server (emulator mode) on port 3001 — safe default     |
| `npm run dev:cloud`               | Dev server (cloud-dev mode) on port 3001 — explicit opt-in |
| `npm run build`                   | Production build                                           |
| `npm run lint` / `typecheck`      | ESLint / strict TypeScript (app + Functions)               |
| `npm run test`                    | Unit tests (emulator-free)                                 |
| `npm run test:firebase`           | Functions build + emulator integration/rules tests         |
| `npm run test:overflow`           | Browser layout-overflow checks (needs running server)      |
| `npm run screenshots`             | Capture review screenshots (needs running server)          |
| `npm run firebase:emulators`      | Start Auth, Firestore, Functions, Storage and UI emulators |
| `npm run firebase:seed` / `reset` | Synthetic emulator seed / guarded reset (emulator only)    |
| `npm run validate`                | Lint + typecheck + unit tests + Functions build + build    |

Browser check scripts: `scripts/auth-check.mjs`, `scripts/parent-check.mjs`,
`scripts/onboarding-check.mjs`, `scripts/dashboard-check.mjs`,
`scripts/cloud-auth-check.mjs`, `scripts/probe-check.mjs`.

## Project structure

```text
src/
  app/[locale]/   Localized routes: (public) landing, (auth) auth/onboarding/
                  dashboard/profile/parent, (dashboard) public previews, dev diagnostics
  components/     brand, ui primitives, layout, landing, preview, auth, onboarding, dashboard
  config/         App identity, grades, boards, languages, MVP scope, onboarding config
  i18n/           next-intl routing/request/navigation
  lib/firebase/   Client/Admin SDK boundaries, env modes, emulators, App Check
  services/       auth/, accounts/ (provisioning, onboarding, dashboard callables)
  styles/         Design tokens (global palette + four theme overrides)
  themes/         Four learning themes + exhaustive grade mapping (1–12)
  types/          Shared domain unions and document types
functions/        Callable Functions: health/context + provisioning, guardian/consent,
                  onboarding and dashboard modules (Admin SDK, emulator-guarded)
messages/         English/Hindi dictionaries (parity-enforced by tests)
scripts/          Emulator seed/reset, dev-mode launcher, browser checks, brand assets
tests/            Unit + Firebase emulator tests (89 unit / 75 emulator at v0.8.0)
docs/             Product, architecture, security, consent and phase reports
firestore.rules / storage.rules / firestore.indexes.json
```

## Documentation

Start with `docs/HANDOVER.md` (current status), `docs/PROGRESS.md`,
`docs/PHASE_04B6_REPORT.md` (latest phase), `docs/SECURITY_AUDIT.md`,
`docs/CLOUD_DEPLOYMENT_PLAN.md`, `docs/AUTHENTICATION.md`,
`docs/ACCOUNT_ARCHITECTURE.md`, `docs/PARENTAL_CONSENT.md`,
`docs/ACADEMIC_ONBOARDING.md`, `docs/DASHBOARD_ARCHITECTURE.md`,
`docs/FIREBASE_SETUP.md` and `docs/DATABASE_SCHEMA.md`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, issue reporting, pull requests,
and validation expectations. Please use synthetic data and preserve the project's
privacy and security safeguards. Report suspected vulnerabilities privately through
[SECURITY.md](SECURITY.md).

## Security

Do not commit secrets, real student data, Firebase Admin credentials, payment secrets or
AI keys. Do not deploy, enable paid services or create cloud accounts without explicit
owner approval. Emulator seed/synthetic-verification data is development-only and must
never be imported into production or presented as legal parental consent. See
`docs/SECURITY.md` and `docs/SECURITY_AUDIT.md`.

## License

Original project software is distributed under the [MIT License](LICENSE).
Third-party components and assets retain their respective licenses and notices,
including the font licenses in `apps/mobile/assets/`. The licence does not grant
permission to use third-party trademarks or redistribute third-party content
without applicable rights. See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution
and review guidelines.
