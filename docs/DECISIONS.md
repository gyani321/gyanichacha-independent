# Architecture Decision Log

Format: lightweight ADRs. Status values: **Accepted**, **Proposed** (needs owner approval),
**Superseded**. Dates use ISO format.

| ID      | Decision                                                  | Status   |
| ------- | --------------------------------------------------------- | -------- |
| ADR-001 | Project-local Git repository inside the home-folder repo  | Accepted |
| ADR-002 | Next.js 16 App Router and React 19                        | Accepted |
| ADR-003 | Tailwind CSS 4 with the Turbopack loader                  | Accepted |
| ADR-004 | Configuration-driven MVP scope                            | Accepted |
| ADR-005 | Exhaustive grade-to-theme mapping plus runtime validation | Accepted |
| ADR-006 | Defer Firebase setup to Phase 2                           | Accepted |
| ADR-007 | Defer heavy client libraries until their first real use   | Accepted |
| ADR-008 | Server Components by default                              | Accepted |
| ADR-009 | Vitest for unit tests now; Playwright later               | Accepted |
| ADR-010 | Separate `questionKeys` collection                        | Accepted |
| ADR-011 | Unified entitlement model for paid and reward access      | Accepted |
| ADR-012 | Explicit copyright year instead of runtime clock          | Accepted |
| ADR-013 | Align `@types/node` with the Node 24 runtime              | Accepted |
| ADR-014 | Provisional neutral design tokens, no final branding      | Accepted |
| ADR-015 | No public leaderboards for Classes 1–3                    | Proposed |
| ADR-016 | Status-labelled documentation, no fake completion         | Accepted |
| ADR-017 | Independent interface and content languages               | Accepted |
| ADR-018 | Create planned module folders only on first real use      | Accepted |
| ADR-019 | Separate improvement-based leaderboard category           | Proposed |
| ADR-020 | Defer PWA/offline support to a later phase                | Accepted |

---

## ADR-001 — Project-local Git repository

**Date:** 2026-12-10
**Status:** Accepted

**Context:** `C:\Users\MAYUR` is itself a Git repository, and the project directory is nested inside
it. Running project commands against the home repository would mix unrelated personal files and
project commits.

**Decision:** Initialize a separate Git repository in `C:\Users\MAYUR\Desktop\gyanichacha` and commit
project work only there. Do not add a remote or push without approval.

**Consequences:** The home repository may see this directory as an untracked nested repository. The
project repository is the source of truth for GyaniChacha. The parent repository should not be used to
stage project files.

---

## ADR-002 — Next.js 16 App Router and React 19

**Date:** 2026-12-10
**Status:** Accepted

**Context:** The platform needs server rendering, routing, metadata, future route handlers and a
framework that supports a large app. Next.js 16.5.1 is the current stable scaffold version.

**Decision:** Use the App Router with React 19 and TypeScript strict mode. Follow the bundled Next.js
16 documentation when APIs differ from older knowledge.

**Consequences:** Server Components are the default. Client components require `"use client"`.
Next.js upgrade reminders must be reviewed rather than ignored blindly.

---

## ADR-003 — Tailwind CSS 4 with the Turbopack loader

**Date:** 2026-12-10
**Status:** Accepted

**Context:** `create-next-app` generated Tailwind 4.3.3 with `@tailwindcss/turbopack` and no PostCSS
config. Next.js 16 builds with Turbopack by default.

**Decision:** Keep the generated Turbopack loader setup and Tailwind 4 CSS-first theme configuration.
Do not add a duplicate PostCSS pipeline unless the project switches to webpack/Rspack.

**Consequences:** Tailwind tokens live in `src/styles/tokens.css` and are imported by
`src/app/globals.css`. Build and development both depend on Turbopack CSS handling.

---

## ADR-004 — Configuration-driven MVP scope

**Date:** 2026-12-10
**Status:** Accepted

**Context:** The long-term platform supports Classes 1–12 and multiple boards/languages, while the
first release is CBSE Classes 6–8, Mathematics/Science, English/Hindi.

**Decision:** Store MVP limits in `src/config/mvp.ts` and related config files. UI and business logic
read configuration instead of hardcoding class/board/language rules.

**Consequences:** Expanding scope is a configuration change plus content availability work, not a
rewrite. Config values still need validation and tests as they become authoritative.

---

## ADR-005 — Exhaustive grade-to-theme mapping plus runtime validation

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Themes are selected by class. Invalid or missing grades must not silently produce a
random experience, and adding a grade should not leave a theme unassigned.

**Decision:** Use `Record<Grade, LearningThemeId>` for compile-time exhaustiveness, plus
`parseGrade`/`getThemeIdForGrade` runtime validation. Invalid input returns `null` in the try
function and throws `RangeError` in the strict function. Cover valid ranges, boundaries, strings and
invalid values with Vitest.

**Consequences:** Onboarding must collect a valid grade before theme selection. Callers choose
between explicit failure and a nullable lookup. Tests enforce range/map agreement.

---

## ADR-006 — Defer Firebase setup to Phase 2

**Date:** 2026-12-10
**Status:** Accepted

**Context:** The current assignment explicitly forbids connecting to a live Firebase project or
inventing credentials. A Firebase design is still required.

**Decision:** Document the proposed schema, rules approach and contracts, but do not install Firebase
SDKs, create projects, add emulator config or write security rules in Phase 1.

**Consequences:** Phase 1 can be validated without cloud dependencies. Phase 2 must begin with
emulator-first setup and owner approval.

---

## ADR-007 — Defer heavy client libraries until their first real use

**Date:** 2026-12-10
**Status:** Accepted

**Context:** The stack lists shadcn/ui, Zustand, TanStack Query, next-intl, Framer Motion, Lucide,
Playwright and Firebase. Installing all now would add unused code and configuration.

**Decision:** Install only what the current phase uses. Add each library when the phase that needs it
begins, with compatible versions and a documented role.

**Consequences:** Faster foundation, fewer security and upgrade surfaces. The architecture still
reserves folders and boundaries for these tools.

---

## ADR-008 — Server Components by default

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Most screens are read-heavy and should not ship unnecessary JavaScript, especially on
low-end devices used by students.

**Decision:** Prefer Server Components for pages/layouts and data reads. Add Client Components only
for interaction, browser APIs or client-side state.

**Consequences:** Client boundaries must be deliberate. Sensitive logic stays server-side. Component
tests for server components may need E2E coverage.

---

## ADR-009 — Vitest for unit tests now; Playwright later

**Date:** 2026-12-10
**Status:** Accepted

**Context:** The only implemented business logic is pure TypeScript. A browser E2E framework is not
needed yet.

**Decision:** Use Vitest for unit tests in Phase 1. Add Playwright for critical journeys when real
flows exist (target Phase 10, earlier only with approval).

**Consequences:** Fast, dependency-light tests now. E2E confidence must not be claimed until
Playwright and real flows exist.

---

## ADR-010 — Separate `questionKeys` collection

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Firestore rules apply to documents, not fields. Embedding answer keys in question
documents would make them readable whenever questions are readable.

**Decision:** Keep question content in `questions` and answer keys/rubrics in `questionKeys`, with no
client read or write access to keys. Deliver sanitized questions through server functions.

**Consequences:** Assessment delivery requires a server endpoint. Content tooling must update both
documents. All key changes are audited.

---

## ADR-011 — Unified entitlement model for paid and reward access

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Premium access can come from paid subscriptions, reward redemption, trials or admin
grants. Separate access checks would drift and create security holes.

**Decision:** Use a single `entitlements` collection as the access source of truth, with source
references back to subscriptions/rewards. Server code issues, expires and revokes entitlements.

**Consequences:** Premium UI checks an entitlement summary from the server. Payments and rewards
share expiry/revocation logic. Prices and reward values remain configuration.

---

## ADR-012 — Explicit copyright year instead of runtime clock

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Next.js 16 Cache Components rejects `new Date()` during prerendering because the value is
unstable between renders.

**Decision:** Store `APP_COPYRIGHT_YEAR` in `src/config/app.ts` and update it deliberately. Do not read
the current clock in a prerendered component.

**Consequences:** The footer stays statically prerenderable. A yearly maintenance task is required.

---

## ADR-013 — Align `@types/node` with the Node 24 runtime

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Vitest 5 requires `@types/node` `^22` or `>=24`, while the scaffold pinned `^20`.
Installing Vitest produced a peer conflict.

**Decision:** Upgrade `@types/node` to `^24` to match the local Node 24.15.0 runtime instead of using
`--force` or `--legacy-peer-deps`.

**Consequences:** Type definitions match runtime APIs more closely. If deployment moves to Node 20,
the types must be revisited.

---

## ADR-014 — Provisional neutral design tokens, no final branding

**Date:** 2026-12-10
**Status:** Accepted

**Context:** The assignment explicitly defers logo, mascot and permanent brand colours to a dedicated
branding phase.

**Decision:** Provide a small neutral token set for a coherent development shell. Mark it provisional
and do not build theme-specific visual systems yet.

**Consequences:** The landing page looks intentional without pre-empting brand decisions. Phase 3
replaces tokens through semantic names rather than page-level rewrites.

---

## ADR-015 — No public leaderboards for Classes 1–3

**Date:** 2026-12-10
**Status:** Proposed — requires owner approval

**Context:** Public competitive ranking can create pressure and privacy concerns for young children.
The product vision prefers personal achievements for Little Explorers.

**Decision (proposed):** Default Classes 1–3 to private, personal achievement views with no public
rank. Allow class-level or teacher-visible summaries only with appropriate consent.

**Consequences:** Leaderboard eligibility must be configuration-driven and consent-aware. This remains
a product/legal decision, not an implementation default.

---

## ADR-016 — Status-labelled documentation, no fake completion

**Date:** 2026-12-10
**Status:** Accepted

**Context:** The project will be built over many phases, and future agents could mistake proposed
architecture for implemented product.

**Decision:** Every major document and feature list distinguishes Implemented, Planned, Proposed and
Deferred. Validation results are recorded from actual command runs.

**Consequences:** Documentation must be updated when status changes. Do not describe a proposed
Firebase integration as working.

---

## ADR-017 — Independent interface and content languages

**Date:** 2026-12-10
**Status:** Accepted

**Context:** A student may prefer an English interface while learning in Hindi, or vice versa.

**Decision:** Store `interfaceLanguage` and `contentLanguage` separately and never derive one from the
other automatically.

**Consequences:** Onboarding asks for both where appropriate. Translation fallbacks must be visible.
Layouts must tolerate longer localized strings.

---

## ADR-018 — Create planned module folders only on first real use

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Creating dozens of empty feature/hook/service folders adds noise and can imply completed
work.

**Decision:** Document the planned layout but create a module when its first implementation lands.

**Consequences:** The repository stays honest and navigable. Future agents should follow the
documented target layout rather than inventing parallel structures.

---

## ADR-019 — Separate improvement-based leaderboard category

**Date:** 2026-12-10
**Status:** Proposed — requires owner approval

**Context:** Ranking only by absolute XP favours students who started earlier or grind easy content.
The product vision prioritises improvement.

**Decision (proposed):** Add improvement-based rankings that compare verified progress over a period,
with anti-farming caps and age-appropriate participation.

**Consequences:** Requires a defensible improvement formula, baseline handling and privacy review.
Not part of Phase 1.

---

## ADR-020 — Defer PWA/offline support

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Offline learning would improve access but adds caching, sync, conflict and privacy
complexity.

**Decision:** Keep the web app responsive and installable-ready in structure, but do not implement a
service worker or offline data model in Phase 1.

**Consequences:** Do not promise offline access in UI copy. Revisit after the core learning loop and
data model are stable.
