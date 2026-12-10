# Project Context

**Last updated:** 2026-12-10
**Current phase:** Phase 0 and Phase 1 — documentation, architecture and project foundation.

## 1. What this project is

GyaniChacha is an EdTech platform for Indian students from Class 1 to Class 12, with parents,
teachers, reviewers and administrators as supporting roles. The first public release is deliberately
narrow: CBSE, Classes 6–8, Mathematics and Science, English and Hindi, responsive web.

The long-term differentiator is structured, personalized, multilingual and gamified learning with an
age-adaptive interface — not a video catalogue.

## 2. Current implementation status

Implemented and locally testable:

- Next.js 16 App Router project with React 19 and strict TypeScript.
- Tailwind CSS 4 through the Turbopack loader.
- ESLint, Prettier, Vitest and npm validation scripts.
- Typed configuration for grades, boards, languages and MVP scope.
- Four learning-theme definitions and an exhaustively typed grade-to-theme mapping.
- Unit tests for the mapping, including invalid inputs.
- Temporary development landing page, error page and not-found page.
- Project documentation, `AGENTS.md`, `.env.example` and Git ignore rules.

Not implemented and not claimed:

- Firebase project, emulators, security rules or Cloud Functions.
- Authentication, parental consent or onboarding.
- Final design system, shadcn/ui components, mascot or brand palette.
- Curriculum content, video ingestion, notes or translations.
- Assessments, progress, XP, GyaniCoins, badges or leaderboards.
- Premium subscriptions, payments, rewards or entitlements.
- AI tutor, planner or adaptive recommendations.
- PWA, mobile apps, analytics or deployment.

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
| Firebase          | Not connected                                   |
| Package manager   | npm                                             |
| Git remote        | None                                            |

The parent folder `C:\Users\MAYUR` is itself a Git repository. This project has its own repository
created inside it, so the project repository is the correct scope for all project commits.

## 4. Constraints

- Do not create a live Firebase project or enable billing in this phase.
- Do not invent credentials or commit secrets.
- Do not deploy or configure the production domain without approval.
- Do not create a remote GitHub repository or push without approval.
- Do not build final branding, mascot artwork or the complete marketing site yet.
- Do not use real student data.
- All future privileged writes must be server-authoritative.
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
| `tests/themes/grade-theme.test.ts` | Mapping tests                                     |
| `AGENTS.md`                        | Rules for future AI agents                        |

## 6. Documentation map

| Document                                   | Use                                                   |
| ------------------------------------------ | ----------------------------------------------------- |
| [PROJECT_VISION.md](PROJECT_VISION.md)     | Product vision, users, principles and success metrics |
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md)   | This file: current state and constraints              |
| [REQUIREMENTS.md](REQUIREMENTS.md)         | Functional, non-functional and role requirements      |
| [FEATURES.md](FEATURES.md)                 | Feature catalogue with status                         |
| [ARCHITECTURE.md](ARCHITECTURE.md)         | System design, layers and module boundaries           |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)   | Proposed Firestore collections, fields and rules      |
| [UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md) | Age-adaptive themes, accessibility and UX rules       |
| [SECURITY.md](SECURITY.md)                 | Threat model, child privacy, authz and secrets        |
| [CONTENT_POLICY.md](CONTENT_POLICY.md)     | Licensing, review workflow and AI content policy      |
| [API_CONTRACTS.md](API_CONTRACTS.md)       | Proposed callable functions and route contracts       |
| [TESTING_STRATEGY.md](TESTING_STRATEGY.md) | Test pyramid, tooling and quality gates               |
| [ROADMAP.md](ROADMAP.md)                   | Phases 0–12, deliverables and exit gates              |
| [PROGRESS.md](PROGRESS.md)                 | Implemented, tested, pending and blocked work         |
| [DECISIONS.md](DECISIONS.md)               | Architecture decision log                             |
| [CHANGELOG.md](CHANGELOG.md)               | User-visible and structural changes                   |
| [KNOWN_ISSUES.md](KNOWN_ISSUES.md)         | Active limitations and blockers                       |

## 7. Decisions awaiting owner approval

- Verifiable parental-consent method and age-gating flow.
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
npm run dev
```

Then open <http://localhost:3000>. No environment variables are required for the current phase.

Validation:

```bash
npm run validate
```

## 9. Next phase

Phase 2 is Firebase configuration, emulator setup and security rules. It is not approved yet. Do not
start it until the owner explicitly approves Phase 2.
