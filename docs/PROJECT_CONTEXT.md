# Project Context

Phase 12 adds a native Flutter client under apps/mobile. See [mobile setup](MOBILE_SETUP_GUIDE.md) for isolated operation. Phase 11 web evidence remains historical. Hosted acceptance, native distribution and deferred providers remain gated.

## Phase 11 · Production readiness

Phase 11 supersedes historical stop-before-11 notes. The release gate is local verification only, with owner acceptance pending. AI phases 9.2 and 9.3 remain deferred. Phase 12 is outside scope. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

The owner approved Phase 10 as one consolidated local reporting phase after the Phase 9.1 foundation. Phases 9.2 and 9.3 are deferred by owner decision. No external services, real minor participation or Phase 11 work. Earlier status headings below are historical.

## Phase 9.1 · Curriculum tutor

Current local scope is the [Phase 9.1 foundation](PHASE_09_TRACKER.md). Prior Phase 8.3 publishing and moderation remain authoritative. Historical deferrals below describe earlier scopes. No real AI, minors or hosted changes.

## Phase 8.3 · Direct publishing, editing and moderation

This is the latest owner-approved local scope. The [publishing policy](DIRECT_PUBLISHING_POLICY.md) replaces earlier mandatory review and self-review requirements for educational material. Optional review, verified accounts, staging restrictions, scope, grading, membership and disabled payments remain. See the [phase report](PHASE_08_3_REPORT.md), [matrix](PHASE_08_3_TEST_MATRIX.md) and [recovery state](CHECKPOINT.md). Deployment, live changes and Phase 9 require separate owner authorization.

## Phase 8.2 · Local payment infrastructure

Owner approval covers local provider-independent billing infrastructure and synthetic payment tests. No payment provider integration, hosted checkout or live billing was approved. See [Phase 8.2](PHASE_08_2_REPORT.md).

## Phase 8.1 · Membership and entitlements

Phase 8.1 is owner-approved for local development. The current implementation and test boundaries are in the [Phase 8.1 report](PHASE_08_1_REPORT.md). Earlier foundation status sections are historical. Live acceptance remains separate.

**Last updated:** 2026-12-11
**Current phase:** Phases 0–3 + 3.1 complete; Phase 4B.1 prepared live cloud integration against
the owner's existing Spark project `gyanichacha-913e9` (cloud-dev mode only). Emulator mode
(`demo-gyanichacha`) remains the safe default. Nothing has been deployed; no Blaze billing.

## 1. What this project is

GyaniChacha is an EdTech platform for Indian students from Class 1 to Class 12, with parents,
teachers, reviewers and administrators as supporting roles. The first public release is deliberately
narrow: CBSE, Classes 6–8, Mathematics and Science, English and Hindi, responsive web.

The long-term differentiator is structured, personalized, multilingual and gamified learning with an
age-adaptive interface — not a video catalogue.

Longer-term owner direction (documented, not implemented): competitive-examination programs
(JEE Main/Advanced, NEET UG, foundation courses, Class 11–12 and dropper batches, PYQs, daily
practice, full-length mocks, exam-specific marking schemes, analytics, and a future Mission
Achievers theme) modeled as programs/courses/batches **separate from school grade/board** — see
`docs/ROADMAP.md` and `docs/DATABASE_SCHEMA.md` §8. The school MVP above is unchanged.

## 2. Current implementation status

Implemented and locally testable:

- Next.js 16 App Router project with React 19 and strict TypeScript.
- Tailwind CSS 4 through the Turbopack loader.
- ESLint, Prettier, Vitest and npm validation scripts.
- Typed configuration for grades, boards, languages and MVP scope.
- Four learning-theme definitions and an exhaustively typed grade-to-theme mapping.
- Unit tests for the mapping, including invalid inputs.
- Temporary development landing page, error page and not-found page.
- Firebase client and Admin SDK foundations with emulator-first environment separation, plus an
  explicit cloud-dev mode (`npm run dev:cloud`, project-locked to `gyanichacha-913e9`, Auth +
  Firestore only) alongside the emulator default (`npm run dev:local`).
- Firebase Emulator Suite for Auth, Firestore, Functions, Storage and UI.
- Deny-by-default Firestore and Storage rules with emulator tests.
- Two minimal callable functions: `healthCheck` and `getAuthenticatedContext`.
- Deterministic synthetic seed and guarded reset scripts.
- Optional App Check foundation, disabled by default and unenforced.
- Development-only Firebase diagnostics route.
- Project documentation, `AGENTS.md`, environment templates and Git ignore rules.

Not implemented and not claimed:

- Deployed rules/indexes/functions/hosting, Blaze billing, or production credentials. (A live
  Spark project exists and is owner-created; cloud-dev connects to it, but nothing is deployed
  to it and Admin credentials are not configured — see `docs/PHASE_04B1_REPORT.md`.)
- Authentication UI, parental consent flow or onboarding.
- Final design system, shadcn/ui components, mascot or brand palette.
- Production curriculum content, video ingestion, notes or translations.
- Assessments, progress, XP, GyaniCoins, badges or leaderboard business logic.
- Premium subscriptions, payments, rewards or entitlement issuance.
- AI tutor, planner or adaptive recommendations.
- PWA, mobile apps, analytics, monitoring or deployment.

See [PROGRESS.md](PROGRESS.md) for the authoritative status.

## 3. Environment

| Item              | Value                                           |
| ----------------- | ----------------------------------------------- |
| Operating system  | Windows 11 Home Single Language                 |
| Working directory | `C:\Users\MAYUR\Desktop\gyanichacha`            |
| Node.js           | v24.15.0                                        |
| npm               | 11.12.1                                         |
| Git               | 2.55.0                                          |
| Framework         | Next.js 16.5.1                                  |
| React             | 19.3.1                                          |
| TypeScript        | 5.x (strict)                                    |
| Tailwind CSS      | 4.3.3 (pinned by the Next.js scaffold)          |
| ESLint            | 10.x (peer warnings documented in KNOWN_ISSUES) |
| Test runner       | Vitest 5.1.2                                    |
| Firebase          | Emulator Suite only (`demo-gyanichacha`)        |
| Firebase CLI      | `firebase-tools` 15.39.0 (project-local)        |
| Java              | 22.0.1                                          |
| Package manager   | npm                                             |
| Git remote        | None                                            |

The parent folder `C:\Users\MAYUR` is itself a Git repository. This project has its own repository
created inside it, so the project repository is the correct scope for all project commits.

## 4. Constraints

- Do not deploy rules/indexes/functions/hosting, enable Blaze billing, create real student
  accounts, or seed/reset the live project without explicit owner approval per action. The
  owner's Spark project may be used read-only / via explicit cloud-dev mode (Phase 4B.1).
- Use the local Firebase Emulator Suite with `demo-gyanichacha`.
- Do not invent credentials or commit secrets or service-account files.
- Do not deploy or configure the production domain without approval.
- Do not create a remote GitHub repository or push without approval.
- Do not build final branding, mascot artwork or the complete marketing site yet.
- Do not use real student data; emulator seed content is synthetic and development-only.
- All privileged writes must be server-authoritative.
- Only free and open-source development tools unless the owner approves otherwise.

## 5. Key files

| Path                               | Purpose                                           |
| ---------------------------------- | ------------------------------------------------- |
| `src/config/mvp.ts`                | First-release board, classes, subjects, languages |
| `src/config/grades.ts`             | Class definitions                                 |
| `src/config/boards.ts`             | Board definitions and availability                |
| `src/config/languages.ts`          | Interface/content language definitions            |
| `src/themes/grade-theme.ts`        | Grade-to-theme mapping and validation             |
| `src/themes/learning-themes.ts`    | Four theme definitions                            |
| `src/types/domain.ts`              | Compile-time domain unions                        |
| `src/app/page.tsx`                 | Temporary development landing page                |
| `src/lib/firebase/`                | Client, Admin, config, emulator and App Check     |
| `src/services/`                    | Minimal typed service foundations                 |
| `functions/src/`                   | Two callable functions and shared utilities       |
| `firestore.rules`                  | Deny-by-default Firestore policy                  |
| `storage.rules`                    | Deny-by-default Storage policy                    |
| `scripts/seed-emulator.ts`         | Deterministic synthetic emulator seed             |
| `tests/firebase/`                  | Rules, function and script-safety tests           |
| `tests/themes/grade-theme.test.ts` | Mapping tests                                     |
| `AGENTS.md`                        | Rules for future AI agents                        |

## 6. Documentation map

| Document                                                 | Use                                                   |
| -------------------------------------------------------- | ----------------------------------------------------- |
| [PROJECT_VISION.md](PROJECT_VISION.md)                   | Product vision, users, principles and success metrics |
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md)                 | This file: current state and constraints              |
| [REQUIREMENTS.md](REQUIREMENTS.md)                       | Functional, non-functional and role requirements      |
| [FEATURES.md](FEATURES.md)                               | Feature catalogue with status                         |
| [ARCHITECTURE.md](ARCHITECTURE.md)                       | System design, layers and module boundaries           |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)                 | Proposed Firestore collections, fields and rules      |
| [UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)               | Age-adaptive themes, accessibility and UX rules       |
| [SECURITY.md](SECURITY.md)                               | Threat model, child privacy, authz and secrets        |
| [CONTENT_POLICY.md](CONTENT_POLICY.md)                   | Licensing, review workflow and AI content policy      |
| [API_CONTRACTS.md](API_CONTRACTS.md)                     | Proposed callable functions and route contracts       |
| [TESTING_STRATEGY.md](TESTING_STRATEGY.md)               | Test pyramid, tooling and quality gates               |
| [FIREBASE_SETUP.md](FIREBASE_SETUP.md)                   | Firebase configuration, SDKs and production checklist |
| [EMULATOR_GUIDE.md](EMULATOR_GUIDE.md)                   | Emulator workflow, ports, seed accounts and reset     |
| [FIREBASE_SECURITY_RULES.md](FIREBASE_SECURITY_RULES.md) | Rules policy and test coverage                        |
| [PHASE_02_REPORT.md](PHASE_02_REPORT.md)                 | Phase 2 implementation and validation report          |
| [ROADMAP.md](ROADMAP.md)                                 | Phases 0–12, deliverables and exit gates              |
| [PROGRESS.md](PROGRESS.md)                               | Implemented, tested, pending and blocked work         |
| [DECISIONS.md](DECISIONS.md)                             | Architecture decision log                             |
| [CHANGELOG.md](CHANGELOG.md)                             | User-visible and structural changes                   |
| [KNOWN_ISSUES.md](KNOWN_ISSUES.md)                       | Active limitations and blockers                       |

## 7. Decisions awaiting owner approval

- Verifiable parental-consent method and age-gating flow.
- Approval to deploy Firestore rules/indexes (and later functions/hosting) to the live Spark
  project, to enable Blaze billing (e.g. for live Functions), and to provide Admin credentials
  via ADC or a secret manager. The live project itself already exists (owner-created).
- Whether to enforce App Check at launch and with which provider.
- Which data-retention periods to adopt.
- Whether the first release supports phone OTP, email/password, or both.
- Leaderboard participation rules and whether younger classes opt in at all.
- Whether Class 1–3 should have any public competitive ranking (current proposal: no).
- Subscription price points, reward values and premium feature boundaries.
- The consent and grievance workflow required for Indian child-privacy compliance.
- Final brand palette, typography, logo and mascot.

Legal and privacy questions are listed in [SECURITY.md](SECURITY.md) and must be reviewed by a
qualified professional before public launch.

## 8. How to run

```bash
npm install
npm run firebase:emulators   # terminal 1
npm run firebase:seed        # terminal 2, once per emulator session
npm run dev                  # terminal 3
```

Then open <http://localhost:3001> (`npm run dev:local -p 3001` via `dev-mode`, or `npm run dev`
with `-p 3001`). Local emulator values live in `.env.local` (templates: `.env.example`,
`.env.emulator.example`); live cloud-dev values live in the git-ignored `.env.cloud.local`
(template `.env.cloud.example`, start with `npm run dev:cloud`). Never run both modes at once.
Emulator data persists outside Git in `D:\GyaniChacha\emulator-data` (override with
`GYANICHACHA_EMULATOR_DATA_DIR`) and is imported on start / exported on graceful stop; see
`docs/EMULATOR_GUIDE.md`.

Validation:

```bash
npm run validate
npm run test:firebase
```

## 9. Next phase

Phases 3 and 3.1 (brand/design system, four previews, refinement) are complete. Phase 4
(authentication, parental consent, onboarding) has **not** been started and requires explicit
owner approval, including decisions on auth providers and consent method. Deployment of
rules/indexes/functions to the live Spark project is a separate, approval-gated step
(Phase 4B.1 prepared the connection only). Competitive-examination programs are documented
future expansion, not a started phase.
