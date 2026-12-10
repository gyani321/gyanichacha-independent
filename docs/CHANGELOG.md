# Changelog

All notable changes to this project are documented here. The project is pre-release and not deployed.

## [0.1.0] — 2026-12-10

### Added

- Next.js 16 App Router foundation with React 19 and strict TypeScript.
- Tailwind CSS 4 setup through the Turbopack loader and provisional design tokens.
- ESLint, Prettier, Vitest and npm scripts for lint, typecheck, test, format and build.
- Typed application configuration for identity, grades, boards, languages and MVP scope.
- Four age-adaptive theme definitions and an exhaustively typed grade-to-theme mapping.
- Runtime grade validation with tests covering all classes, boundaries, numeric strings and invalid
  inputs.
- Temporary responsive development landing page with project identity, tagline, MVP scope, theme
  overview and honest implementation status.
- Root error boundary and not-found page.
- Reusable header, footer, badge and learning-stages components.
- Project documentation suite: vision, context, requirements, features, architecture, database
  schema, UI/UX, security, content policy, API contracts, testing, roadmap, progress, decisions,
  known issues and this changelog.
- `AGENTS.md` with instructions for future AI agents.
- `.env.example` with empty placeholders for future integrations.
- `.gitignore` rules for secrets, build output, dependencies, Firebase artifacts and test reports.
- Project-local Git repository.

### Changed

- Upgraded `@types/node` from the scaffold's `^20` to `^24` to match the Node 24 runtime and satisfy
  Vitest 5 peer requirements.
- Replaced the scaffold README with project-specific setup and status documentation.
- Added `poweredByHeader: false` to the Next.js configuration.

### Fixed

- Removed a runtime `new Date()` read from the prerendered footer after Next.js Cache Components
  rejected it, replacing it with an explicit copyright-year configuration value.
- Corrected the learning-stages import to read theme IDs from the domain types module.

### Security

- No Firebase project, credentials, payment keys or AI keys were created or committed.
- Environment template contains placeholders only.
- `.env*` files are ignored except `.env.example`.
- No real student data is used anywhere.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — 35 tests passed.
- `npm run build` — passed; `/` and `/_not-found` prerendered.
- `npm run format:check` — recorded in `docs/PROGRESS.md`.

### Notes

- Firebase, authentication, content, assessments, gamification, payments, AI and deployment are not
  implemented.
- Phase 2 requires explicit owner approval.
