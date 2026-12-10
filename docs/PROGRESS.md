# Project Progress

**Last updated:** 2026-12-10
**Authoritative status:** This file records what is implemented and tested. Other documents may
describe proposed architecture; do not confuse the two.

## 1. Phase summary

| Phase                                                   | Status                                  |
| ------------------------------------------------------- | --------------------------------------- |
| Phase 0 — Documentation and architecture                | Complete                                |
| Phase 1 — Next.js initialization and project foundation | Complete                                |
| Phase 2 — Firebase, emulators and security rules        | Not started — blocked on owner approval |
| Phases 3–12                                             | Not started                             |

## 2. Environment used

| Item                | Value                           |
| ------------------- | ------------------------------- |
| OS                  | Windows 11 Home Single Language |
| Node.js             | v24.15.0                        |
| npm                 | 11.12.1                         |
| Git                 | 2.55.0                          |
| Next.js             | 16.5.1                          |
| React               | 19.3.1                          |
| TypeScript          | 5.x strict                      |
| Tailwind CSS        | 4.3.3                           |
| ESLint              | 10.16.0                         |
| Prettier            | 3.10.2                          |
| Vitest              | 5.1.2                           |
| `@types/node`       | 24.19.5                         |
| Firebase            | Not installed or connected      |
| npm vulnerabilities | 0 reported at install time      |

## 3. Implemented in Phase 1

### Application shell

- Next.js App Router with `src/` directory and `@/*` import alias.
- Root layout with metadata, skip link, header, main landmark and footer.
- Temporary responsive development landing page containing the project name, description, tagline,
  MVP scope, four theme summaries and an honest implementation-status panel.
- Route error boundary and not-found page.
- Tailwind CSS 4 via `@tailwindcss/turbopack`.
- Provisional semantic design tokens in `src/styles/tokens.css`.
- Reduced-motion media query, visible focus styles and accessible skip navigation.

### Configuration

- `src/config/app.ts` — identity, domain, tagline, phase and copyright year.
- `src/config/grades.ts` — all 12 class definitions.
- `src/config/boards.ts` — CBSE, ICSE, Maharashtra and MP board definitions with availability flags.
- `src/config/languages.ts` — English, Hindi, Marathi and Gujarati with independent interface/content
  availability and MVP flags.
- `src/config/mvp.ts` — CBSE, Classes 6–8, Mathematics/Science, English/Hindi.
- `src/types/domain.ts` — compile-time unions for grades, themes, boards, languages and roles.

### Theme system foundation

- Four theme definitions: Little Explorers (1–3), Young Explorers (4–6), Knowledge Champions (7–9),
  Future Achievers (10–12).
- Exhaustive `Record<Grade, LearningThemeId>` mapping.
- Runtime grade parsing for numbers and numeric strings.
- Strict lookup throws `RangeError` on invalid input; nullable lookup returns `null`.
- Type guards for grades and theme IDs.
- No visual theme system yet; that is Phase 3.

### Tooling

- ESLint with Next.js core-web-vitals and TypeScript configs.
- Prettier with format scripts and ignore rules.
- Vitest with path alias and `.mts` config.
- npm scripts: `dev`, `build`, `start`, `lint`, `lint:fix`, `typecheck`, `test`, `test:watch`,
  `format`, `format:check`, `validate`.
- `engines.node >=20.9.0`.

### Documentation and repository hygiene

- Full `docs/` suite required by the assignment.
- `AGENTS.md` with phase, security, testing and documentation rules.
- `README.md`, `.env.example` and hardened `.gitignore`.
- Project-local Git repository; no remote and no push.

## 4. Grade-to-theme mapping

| Grade | Range     | Theme               |
| ----- | --------- | ------------------- |
| 1–3   | inclusive | Little Explorers    |
| 4–6   | inclusive | Young Explorers     |
| 7–9   | inclusive | Knowledge Champions |
| 10–12 | inclusive | Future Achievers    |

Valid: integers 1–12 and numeric strings such as `"7"` or `" 12 "`.

Rejected: `0`, `13`, negative numbers, fractions, `NaN`, `Infinity`, empty/whitespace strings,
non-numeric strings, `null`, `undefined`, objects, arrays and booleans.

## 5. Tests

`tests/themes/grade-theme.test.ts` — 35 tests covering:

- All 12 grade mappings.
- Boundary grades (1, 3, 4, 6, 7, 9, 10, 12).
- Exact single-theme coverage for every grade.
- Agreement between theme ranges and the explicit map.
- Full theme definition lookup.
- Numeric-string parsing.
- Invalid numeric inputs.
- Invalid non-numeric inputs.
- Grade/theme type guards.

Additional planned tests are listed in [TESTING_STRATEGY.md](TESTING_STRATEGY.md). They are not
implemented and must not be reported as passing.

## 6. Validation results

Run on 2026-12-10 in the project workspace.

| Command                | Result | Notes                                                               |
| ---------------------- | ------ | ------------------------------------------------------------------- |
| `npm run lint`         | Passed | ESLint 10 with `eslint-config-next` 16.5.1                          |
| `npm run typecheck`    | Passed | `tsc --noEmit`, strict TypeScript                                   |
| `npm run test`         | Passed | 1 test file, 35 tests                                               |
| `npm run build`        | Passed | Static `/` and `/_not-found`; Cache Components enabled              |
| `npm run format:check` | Passed | All matched files use Prettier style                                |
| Production smoke test  | Passed | HTTP 200 on port 3100; name, tagline and development notice present |

The initial production build failed because `new Date()` was read during prerender. It was replaced
with an explicit copyright-year configuration value, after which the build passed. The full
`npm run validate` chain (lint → typecheck → test → build) was then run successfully.

## 7. Explicitly not implemented

- Firebase project, SDKs, emulators, rules, indexes and Cloud Functions.
- Authentication, registration, parent consent and onboarding.
- Final design system, shadcn/ui, Lucide, Framer Motion, logo, mascot and permanent palette.
- Curriculum content, video ingestion, notes, translations and CMS.
- Assessments, answer-key delivery, attempts, scoring and mistake notebook.
- XP, GyaniCoins, badges, levels, leaderboards and anti-farming logic.
- Premium plans, rewards, entitlements, Razorpay and payment webhooks.
- AI tutor, recommendations, study planner and safety controls.
- PWA, offline support, Flutter app, FCM, analytics and monitoring.
- Playwright, component tests, accessibility automation and Firebase rules tests.
- CI/CD, deployment, production domain, remote Git repository and billing.

## 8. Phase 0 and Phase 1 completion checklist

- [x] Project documentation exists.
- [x] `AGENTS.md` exists.
- [x] Next.js is initialized in the project root (no nested project folder).
- [x] TypeScript strict mode is configured.
- [x] Tailwind CSS is configured and builds.
- [x] Initial `src/` project structure exists.
- [x] Central application configuration exists.
- [x] Grades, boards, languages and MVP scope are configuration-driven.
- [x] Grade-to-theme mapping works and is tested, including invalid grades.
- [x] Environment variable template exists with placeholders only.
- [x] Git is initialized for the project.
- [x] Development landing page renders.
- [x] Lint, typecheck, tests, build and formatting pass.
- [x] `PROGRESS.md` and `CHANGELOG.md` are updated.
- [x] No Firebase project, credentials, billing, deployment or remote push occurred.

## 9. Current blockers and next action

There is no technical blocker to completing Phase 2, but Phase 2 is **not approved**. The owner must
explicitly authorize it. Before Phase 2, the owner should also review:

- Proposed database schema and index assumptions.
- Consent and child-privacy approach.
- Whether to pin ESLint 9 or keep ESLint 10.
- Leaderboard participation policy and the proposed no-public-rank rule for Classes 1–3.

## 10. Next phase — Phase 2 (awaiting approval)

Scope: Firebase project configuration with approval, Emulator Suite, environment separation, App Check
planning, deny-by-default Firestore/Storage rules, rules tests, initial indexes and Admin SDK
isolation.

Do not start until the owner explicitly approves Phase 2.
