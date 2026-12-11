# AGENTS.md — Instructions for AI Coding Agents

These instructions apply to every AI coding agent working on GyaniChacha. Human contributors should
follow them as well.

## 1. Read before changing code

Read these files in order before making changes:

1. `docs/PROJECT_CONTEXT.md` — current phase, constraints and how the docs fit together.
2. `docs/ROADMAP.md` — what is allowed in the current phase and what is explicitly deferred.
3. `docs/PROGRESS.md` — what is implemented, tested and pending.
4. `docs/ARCHITECTURE.md` and the module-specific document for the area you are touching.
5. `docs/DECISIONS.md` and `docs/KNOWN_ISSUES.md` — accepted decisions and active blockers.

If documentation conflicts with a user instruction, ask the user which one wins. Do not silently
change scope.

## 2. Project and phase discipline

GyaniChacha is built incrementally. Phase 0 (documentation and architecture), Phase 1 (project
foundation) and Phase 2 (emulator-first Firebase backend foundation) are complete. Phase 2 did not
create a live Firebase project, enable billing or deploy anything.

- Do not begin Phase 3, live Firebase project creation, billing, deployment, authentication UI,
  curriculum content, assessments, gamification business logic, payments, AI or mobile work without
  explicit owner approval for that phase.
- Do not advance the roadmap on your own.
- When a phase finishes, update `docs/PROGRESS.md`, `docs/CHANGELOG.md` and `docs/KNOWN_ISSUES.md`.
- Record meaningful architectural choices in `docs/DECISIONS.md`.

## 3. Non-negotiable engineering rules

- Use Next.js App Router with React Server Components by default. Add `"use client"` only when
  interactivity or browser APIs require it.
- Keep TypeScript strict. Do not introduce `any` without a documented reason. Do not suppress errors
  to make checks pass.
- Keep MVP limits, grades, boards, languages and themes configuration-driven. Do not hardcode
  curriculum or business rules in pages or components.
- Prefer the existing structure and conventions over new abstractions. Add dependencies only when the
  current phase needs them.
- Validate all external input on the server. Never trust client-side roles, scores, XP, coins,
  entitlements or payment state.
- Never expose assessment answer keys, Firebase Admin credentials, payment secrets, AI keys or private
  student information to the client.
- Never use real student data in development, tests, examples or screenshots.
- Do not claim an integration works unless it has been exercised. Do not implement fake backend
  behaviour and label it complete.
- Do not deploy, create billable cloud resources, enable paid APIs or configure a production domain
  without explicit approval.
- Do not create a remote Git repository, push code or rewrite history without approval.
- Preserve existing user work. Investigate unfamiliar files before deleting or overwriting them.
- Maintain accessibility: semantic landmarks, keyboard operation, visible focus, sufficient contrast,
  reduced-motion support and responsive layouts.
- Add or update tests for important business logic and bug fixes.

## 4. Current stack and version policy

- Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, ESLint 10, Prettier 3, Vitest 5.
- Use stable, mutually compatible versions. Check peer dependencies before adding packages.
- Node.js 24 is the local runtime; `package.json` declares `>=20.9.0`.
- The Next.js 16 agent block at the bottom of this file is maintained by the framework. Keep it.

## 5. Architecture map

```text
src/app/          Route segments, root layout, error and not-found states
src/components/   ui/ primitives, shared/ product components, layout/ chrome
src/config/       App identity, grades, boards, languages, MVP scope
src/lib/          Framework-agnostic helpers
src/styles/       Design tokens (provisional until Phase 3)
src/themes/       Four learning themes + exhaustive grade mapping
src/types/        Shared domain unions
tests/            Vitest unit and emulator tests
docs/             Source of truth for product and architecture
```

Planned modules such as `features/` and `hooks/` do not exist yet. Create them when their first real
implementation lands.

## 6. Commands

```bash
npm run dev            # development server
npm run lint           # ESLint
npm run typecheck      # strict TypeScript
npm run test           # Vitest unit tests (emulator-free)
npm run test:firebase  # build Functions and run emulator tests
npm run build          # production build
npm run validate       # lint + typecheck + test + build
```

Report a check as passing only after running it in this workspace. If a check cannot run, state the
exact blocker.

## 7. Definition of done for a phase task

- Requirements for the approved phase are implemented without unrelated scope.
- Inputs are validated and privileged operations are server-authoritative.
- Loading, error and empty states exist where the UI needs them.
- Tests cover important business logic; existing tests still pass.
- Lint, typecheck, tests and production build pass, or blockers are documented.
- Documentation reflects the true implementation status and avoids claiming planned features as done.
- No secrets, real student data or forbidden cloud resources were added.

## 8. Environment and security

- Local secrets belong in `.env.local`; only `.env.example` is committed, with empty placeholders.
- Never prefix server secrets with `NEXT_PUBLIC_`.
- Follow `docs/SECURITY.md` for child privacy, authorization, rate limiting, AI safety and payment
  verification requirements.
- Treat unresolved legal and privacy questions as launch blockers, not implementation details.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
