# Architecture Decision Log

Phase 12 Android · Use Android plugin debug signing and USB loopback reverse mappings for isolated device tests. Never distribute this artifact as a release.

Phase 12 · Reuse Firebase Auth and the existing bearer transport. Keep protected data in memory. Use native widgets, platform document pickers and a confirmed external player. Avoid new Firestore clients, signing identities and production connections. See [mobile design](MOBILE_ARCHITECTURE.md).

## Phase 11 · Production readiness

Keep staging fail-closed and require a separate production launcher. Preserve the image PDF and accessible HTML with browser print for searchable text. Review requests manually with an audited queue. Retain the Java-compatible Firebase CLI for isolated local tests only pending toolchain upgrade. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

Keep analytics server-side and bounded. Pin assessment context at start and persist a minimal outcome projection on grading. Retain immutable numeric report snapshots with access-checked recommendation references. Reuse the notification store. Use browser-shaped PDF pages and isolated leased jobs to avoid storage, scheduled Functions or provider dependencies.

## Phase 9.1 · Curriculum tutor

Re-render deterministic replies from authorized references instead of retaining lesson excerpts. Recheck publication and holds inside the transaction before reading blocks. Keep a separate tutor opt-in on the shared demo guard. Any external provider must use [separate reservation and settlement](AI_PROVIDER_INTEGRATION_GUIDE.md).

## Phase 8.3 · Accepted direct publishing and recovery

The owner superseded mandatory independent and Super Admin self-review for educational publishing. Retain review as an optional feedback path. Default the individual grant to false, require contributor ownership and current academic scope, and reserve grant management, report decisions and hold release for Super Admin.

Separate immutable publications from mutable drafts and availability. Use one delivery pointer per content ID, keep policy attached to that identity and change visibility in transactions. Preserve prior publications, authors and reviews. Keep assessment snapshots and attempt-specific rules to protect past results. Prevent repeat learning rewards for the same identity across revisions. Enforce stale version rejection and idempotent retries. Read older records in place with explicit, audited user actions only. [Current policy](DIRECT_PUBLISHING_POLICY.md).

## Phase 8.2 · Local payment infrastructure

Store checkout prices separately by interval and bind them to membership plan versions. Reserve coupon capacity at confirmation and finalize on verified capture. Keep signed provider events internal. Reconcile cumulative provider snapshots and update membership and receipts transactionally. Require isolated demo signals for all mock operations. See [payment architecture](PAYMENT_ARCHITECTURE.md).

## Phase 8.1 · Membership and entitlements

Use a versioned policy per stable educational item. Mirror it transactionally into the live projection and copy it on republish. This preserves editorial revisions and avoids a temporary free window on replacement. Apply any configured unlock method, keep prior earned rights scoped to the learner and curriculum, and recheck access throughout attempts. Time-based expiry runs on read to keep Spark compatibility.

## Phase 7.3 · owner-approved self-review and revision recovery

Only verified active Super Admin accounts may use the audited self-review exception. Preserve separate review and publication. Recover historical revisions by copying them into numbered drafts. Withdraw pending work in place with a cleared assignment. Reuse the same key store and services for up to 20 serial questions. Manage classes through Firestore records and an owner-reviewed gap preview. [Lifecycle](CMS_CONTENT_LIFECYCLE.md).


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
| ADR-021 | Emulator-first Firebase foundation with demo project      | Accepted |
| ADR-022 | Deny-by-default rules with server-only privileged writes  | Accepted |
| ADR-023 | Deterministic parent-link IDs and relationship checks     | Accepted |
| ADR-024 | `server-only` entry point plus script-safe admin core     | Accepted |
| ADR-025 | Two minimal callable functions and Node.js 24 runtime     | Accepted |
| ADR-026 | App Check foundation without enforcement in Phase 2       | Accepted |
| ADR-027 | Deterministic emulator seed and guarded reset scripts     | Accepted |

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

---

## ADR-021 — Emulator-first Firebase foundation with demo project

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Phase 2 must establish Firebase configuration, rules and functions without creating a
live project, enabling billing or risking accidental production access.

**Decision:** Use the Firebase Emulator Suite with the demo project ID `demo-gyanichacha` for all
development and tests. Pin emulator hosts to loopback, reject production environments in emulator
scripts and configuration, and do not deploy or create cloud resources.

**Consequences:** Development and CI need Java and a local Firebase CLI. Emulator data is in memory.
Live project creation, billing and deployment remain separate, owner-approved work.

---

## ADR-022 — Deny-by-default rules with server-only privileged writes

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Firestore rules cannot safely implement scoring, reward caps, payment verification or
complex state machines. Broad client writes would create escalation and economy-integrity risks.

**Decision:** Deny every unlisted path and all client writes to roles, status, XP, coins, levels,
streaks, relationships, consents, ledgers, rewards, subscriptions, entitlements, audit logs and answer
keys. Public reads require both `status == "published"` and `visibility == "public"`. Privileged writes
go through trusted server code using the Admin SDK.

**Consequences:** Every new collection needs an explicit rule and tests. Server code must repeat
authorization and business validation because the Admin SDK bypasses rules. Public queries must
include the same filters the rules evaluate.

---

## ADR-023 — Deterministic parent-link IDs and relationship checks

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Parent access must be verifiable in rules without an unbounded query, and a parent must
not be able to create a link and immediately read a child's data.

**Decision:** Use `${parentUid}_${studentUid}` as the parent-link document ID. Rules require an
existing link with `status == "active"` before granting a parent access. Link creation and revocation
are admin/server workflows.

**Consequences:** Relationship creation requires a trusted workflow. Rules can check one deterministic
document. Parent and teacher access remains separate from the role claim alone.

---

## ADR-024 — `server-only` entry point plus script-safe admin core

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Admin SDK code must never enter a client bundle, but plain Node/`tsx` scripts cannot load
the `server-only` package.

**Decision:** Split the Admin SDK into `admin.ts` (imports `server-only`, re-exports the implementation)
and `admin-core.ts` (plain implementation). Application server code imports `admin.ts`; trusted local
scripts import `admin-core.ts`.

**Consequences:** Accidental Client Component imports fail the build. Scripts remain runnable. The
boundary must be preserved in future admin modules.

---

## ADR-025 — Two minimal callable functions and Node.js 24 runtime

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Phase 2 needs a verified Functions foundation, not business logic. The installed Firebase
CLI supports the Node.js 24 runtime.

**Decision:** Implement only `healthCheck` and `getAuthenticatedContext`. Use the `nodejs24` runtime,
CommonJS output to `functions/lib/index.js`, strict TypeScript and shared middleware/error/validation
utilities. Defer scoring, XP, payments, AI and notification functions.

**Consequences:** Emulator tests can verify authentication and safe responses without inventing
business invariants. Future functions must reuse the middleware and add their own authorization and
idempotency tests.

---

## ADR-026 — App Check foundation without enforcement in Phase 2

**Date:** 2026-12-10
**Status:** Accepted

**Context:** App Check requires a provider registration and production configuration that Phase 2 is
not allowed to create. Enforcing it without a provider would break local development.

**Decision:** Add an optional reCAPTCHA Enterprise foundation that is a no-op in emulator mode and
outside the browser. Do not enforce App Check on Firestore, Storage or callables in Phase 2.

**Consequences:** Attestation is not part of the current security posture. Monitor first, then enforce
in a later approved phase, alongside rate limiting and server-side validation.

---

## ADR-027 — Deterministic emulator seed and guarded reset scripts

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Rules and function tests need realistic synthetic documents, but destructive scripts must
never touch a real project.

**Decision:** Use fixed IDs and timestamps in `scripts/lib/seed-data.ts` so seeding is idempotent.
Guard seed/reset with an explicit emulator flag, the demo project ID and loopback-only hosts. Never
use real student data or commit emulator exports.

**Consequences:** Every fresh emulator session must be seeded. Reset clears Firestore and demo Auth
users but not Storage. Seed content is clearly labelled development-only and not curriculum-verified.

## ADR-028 — Provisional Phase 3 brand with generated SVG assets

**Date:** 2026-12-10
**Status:** Accepted (provisional; owner approval pending before launch)

**Context:** Phase 3 needs a reviewable brand without pretending it is final launch artwork.

**Decision:** Use a purple/amber palette, Plus Jakarta Sans + Inter + Noto Sans Devanagari, an
open-book-and-star logo and an original mascot. Generate all brand SVGs with
`scripts/generate-brand-assets.mjs` so artwork is reproducible and reviewable in diffs.

**Consequences:** Final owner-approved values can replace tokens/assets without layout rewrites.
Contrast must remain WCAG 2.2 AA; tests guard theme/message integrity.

## ADR-029 — next-intl with always-on locale prefix and root-params resolution

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Next.js 16 with Cache Components requires static-friendly locale resolution; the proxy
(renamed middleware) handles routing and the `NEXT_LOCALE` cookie.

**Decision:** Use `next-intl` 4.17.2, `localePrefix: "always"`, locales `en`/`hi`, and resolve the
locale in `src/i18n/request.ts` from `next/root-params` instead of cookies/headers.

**Consequences:** Localized pages stay statically renderable; invalid locales produce the localized 404. Interface language is implemented; content language remains a later concern (ADR-017).

## ADR-030 — Themes as presentation configuration; CSS motion only

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Four age-adaptive experiences must not become four applications, and heavy animation
libraries are not needed for layout previews.

**Decision:** Extend `ThemePresentation` (palette class, navigation, density, achievement style,
focus, motion, mascot presence, leaderboard policy) and remap semantic tokens per theme. Use CSS
keyframes gated by `prefers-reduced-motion`; do not adopt shadcn/ui, Lucide, Framer Motion or
Storybook in Phase 3.

**Consequences:** Shared components/data contracts; a new theme is configuration plus one dashboard
component. Leaderboards appear only in Knowledge Champions and are labelled synthetic.

## ADR-031 — Previews are synthetic, read-only and Firebase-free

**Date:** 2026-12-10
**Status:** Accepted

**Context:** Dashboards must be reviewable before authentication or gamification logic exists.

**Decision:** Preview data lives in `src/data/preview/dashboard-data.ts`, is labelled everywhere,
and never reads or writes Firebase. Invalid grades 404; no real student data is ever used.

**Consequences:** Phase 2 rules/functions remain the only backend surface and stay untouched.
Preview actions are `aria-disabled` placeholders, not fake functionality.

## ADR-032 — Layout overflow is gated by a browser check, not CSS masking

**Date:** 2026-12-11
**Status:** Accepted

**Context:** Phase 3 review screenshots showed clipped content at mobile widths. The causes were
min-content contributions (nowrap rows, navigation lists, fixed lockups) exceeding small
viewports — a class of defect unit tests cannot see.

**Decision:** Add `scripts/overflow-check.mjs` (`npm run test:overflow`, `playwright-core` with
the system browser, no downloaded browser binaries) asserting `document.scrollWidth <=
clientWidth` for homepage/preview routes in EN+HI at 320/360/390/430/768/1024/1440px, run against
the production build. Fix overflow by removing min-content pressure (wrapping, `min-w-0`,
`minmax(0, …)` tracks, responsive breakpoints); never add page-level `overflow-x: hidden`.
Screenshots for owner review are captured by `scripts/capture-screenshots.mjs` from the same
production build with reduced-motion emulation.

**Consequences:** Overflow regressions are measurable at each phase review. The scripts need a
running server and a local browser and stay outside `npm run validate` (KNOWN_ISSUES #27).

## ADR-033 - Emulator data persists outside Git with validated exports and protected snapshots

**Date:** 2026-12-12
**Status:** Accepted

**Context:** Phase 5B.1A found that restarting the emulator suite destroyed administrator
identities, roles and `users` documents (F-02), because the suite ran entirely in memory and the
bootstrap can only promote an existing Auth user. Recovery required re-registering accounts.

**Decision:** Run the emulator suite through `scripts/emulator-data.mjs`, which stores exports at
`D:\GyaniChacha\emulator-data` (override `GYANICHACHA_EMULATOR_DATA_DIR`) with `current/`,
`snapshots/` and `quarantine/`. Startup checks disk space, refuses paths inside the Git working
tree, locks the project to `demo-gyanichacha`, detects occupied ports, builds Functions, validates
and imports `current/`, and exports on graceful shutdown. Invalid exports are quarantined (never
deleted) and the newest valid snapshot is restored. Automatic snapshots rotate (max five); manual
and protected snapshots are never deleted. Isolated tests keep their own in-memory suite and refuse
to start while the persistent suite holds the standard ports. Startup never seeds or resets.

**Consequences:** Administrator identities survive restarts. An abrupt kill or power loss can still
lose changes since the last export, so manual `firebase:backup` snapshots are required at
milestones. Emulator exports remain sensitive synthetic artefacts and must never be committed or
uploaded. The project lock means the persistence CLI cannot be pointed at a live project.

## ADR-034 - Firestore rules keep the legacy `admin` claim; privileged operations stay callable-only

**Date:** 2026-12-12
**Status:** Accepted

**Context:** The audit (F-13) noted `firestore.rules` `isAdmin()` only recognizes the `admin`
custom claim. The newer staff roles (`super-admin`, `editor`, `reviewer`) are not recognized by
client rules, and `isReviewer()` is currently unused. Broadening direct Firestore access for those
roles would be a security-policy change requiring its own review and tests.

**Decision:** Do not change rule semantics in the stabilization sprint. All privileged operations
(admin reads, curriculum writes, provisioning, consent) remain server callables that re-read the
stored `users/{uid}` role and enforce the permission matrix (`functions/src/modules/admin/
permissions.ts`). Direct client Firestore access stays deny-by-default; the legacy `isAdmin()`
claim continues to gate the few admin-readable collections exactly as before. Any future widening
must arrive with dedicated rules tests proving no privilege expansion for students/parents.

**Consequences:** Staff roles work through callables (the implemented admin UI), not direct
Firestore access. A `super-admin` token alone does not unlock admin collections in client rules —
this is intentional defence in depth, not a bug. Documented here so the asymmetry is not
"fixed" casually later.

## ADR-035 - Contributor is a dedicated non-admin role with server-enforced curriculum scopes

**Date:** 2026-12-12
**Status:** Accepted

**Context:** Phase 5 adds website-managed educational content by non-staff authors. Reusing the
admin permission matrix would either over-grant (admin.access exposes shell/audit surfaces) or
force student/parent identity conversion, which the account safeguards forbid.

**Decision:** Introduce role `contributor` (claim + `users.role`, accountKind `contributor`) with
no `admin.access`. Scopes live in `contributorProfiles/{uid}` and are checked server-side on every
authoring operation. Approval (super-admin callable) converts only unprovisioned verified
accounts; provisioned student/parent/staff accounts are refused with a conflict. Suspension flips
`accountStatus`, enforced per-request by every callable. Content revisions are versioned and
immutable once submitted; publishing is super-admin-only (`content.publish`).

**Consequences:** Contributors get a least-privilege workspace (studio routes) with zero admin
surface; assignment granularity (board/grade/subject/curriculum) lives in data, not code.
Cloud staging still needs the 5B.1F accounts-domain gate split before any of this runs live.

## ADR-036 — Real Spark Auth with capability-gated backend features (Phase 5J)

**Date:** 2026-12-13
**Status:** Accepted (owner-directed; Blaze postponed over the ₹3,000 prepayment)

**Context:** Cloud Functions/Storage need Blaze, but real Authentication and Firestore work on
Spark. The previous build refused all cloud credential operations, so the existing Spark project
could not be exercised at all.

**Decision:** Enable real Firebase Auth in cloud-dev/cloud modes for owner-approved adult testers
(UI self-declaration only — not proof of age), keep a typed fail-closed capability matrix
(`src/lib/firebase/capabilities.ts`) so Functions/Storage-dependent UI parks at a restricted
account hub instead of calling unavailable backends, and prepare (not deploy) asia-south1
Functions with scale-to-zero conservative resources.

**Consequences:** Verified Auth identities on Spark are explicitly *not* provisioned GyaniChacha
accounts until the Blaze deploy. No billing, deployment, or public registration is implied.

## ADR-037 — Default-deny cloud staging membership gates ordinary callables; synthetic fixture stays emulator-only

**Date:** 2026-12-13
**Status:** Accepted

**Context:** Accounts/admin/CMS callables were blanket emulator-gated, which would either block a
future Blaze staging deploy entirely or tempt an indiscriminate un-gating.

**Decision:** Ordinary callables now require, outside the emulator, an explicit deploy-time flag
(`GYANICHACHA_CLOUD_STAGING_ENABLED=true`), the allowlisted staging project, a verified email,
and an active unexpired `stagingTesters/{uid}` document re-read per call. `syntheticVerifyGuardian`
keeps the hard emulator gate permanently. The gate is inert until Functions are deployed.

**Consequences:** Blaze staging needs deliberate membership provisioning (audited, revocable) and
no code rewrite; emulator behaviour and synthetic-test semantics are unchanged.

## ADR-038 — Trusted Next.js backend reuses canonical callable handlers on Spark (Phase 5J.1)

**Date:** 2026-12-13
**Status:** Accepted (owner-directed)

**Context:** Dashboards/CMS need a trusted backend, but Cloud Functions require Blaze (postponed).
Duplicating 83 callables into a second backend would fork authorization logic.

**Decision:** The Next.js server route verifies the ID token (Admin SDK, project-pinned) and
invokes each canonical handler via v2 `CallableFunction.run(CallableRequest)` — the exact code
Cloud Functions will serve later. Frontend services use one typed transport
(emulator callables / Next API / deployed Functions) with no silent fallback. Storage-dependent
callables are denied at the route on Spark; synthetic guardian verification stays emulator-only.

**Consequences:** One authorization implementation serves all transports; parity is testable
(probe + integration). The route is a localhost testing backend only — public hosting requires
the Blaze transport switch. Handler bundling loads `functions/lib` by absolute runtime path.

## ADR-039 — Academic management collapses into Boards + Curriculum Explorer over existing callables (Phase 5J.2)

**Date:** 2026-12-13
**Status:** Accepted (owner-directed)

**Context:** Seven separate academic pages (boards/classes/streams/subjects/curriculum/
chapters/topics) made routine hierarchy edits multi-page. The normalized model already
supports the full hierarchy; curricula link subjects, and chapters carry `subjectId` in
seeded data — but `createChapter` only derived that field from a curriculum's singular
subject, leaving multi-subject curricula with unpinned chapters.

**Decision:** Present one hierarchical Curriculum Explorer (subject node = curriculum +
subjectId pair; streams derived from grade configuration/curricula, never hardcoded) as the
primary workspace, composing only existing trusted callables with lazy cached reads.
Preserve all legacy routes. Add one backward-compatible extension: optional `subjectId` on
chapter create/update/import rows, validated server-side against the curriculum's subjects.
Reorder persists as trusted-update number swaps (no new callable/allowlist surface).
Environment labels derive from verified mode/transport; `dev:cloud` binds loopback only.

**Consequences:** No schema migration, rules change or data duplication; Explorer writes
keep identical server authorization (contributors gain nothing). CSV (not XLSX) structured
import reuses the idempotent import job with strengthened dry-run validation. Legacy pages
can be retired/redirected in a later approved cleanup.

## ADR-040 � Simplified auth: one adult declaration, automatic provisioning, catalogue onboarding (Phase 5J.5)

**Date:** 2026-12-15
**Status:** Accepted (owner-directed)

**Context:** The audit (`docs/AUTH_AND_ONBOARDING_AUDIT.md`) showed complexity concentrated
in process, not Firebase Auth: a 3-way eligibility gate on register *and* login, a manual
provisioning button step, a 5-step wizard with a decorative program step and hardcoded
CBSE/Class-6 defaults, completion detouring to marketing previews, and fire-and-forget
verification email. Contributor approval additionally refuses provisioned roles, so blanket
auto-provisioning would break that flow.

**Decision:** One adult-confirmation checkbox at signup, recorded server-side
(`adultConfirmed` + `eligibility`) when provisioning requires it; intent-gated automatic
adult-student provisioning on first verified sign-in (idempotent, type-locked,
claim-converging to the stored role, contributor-purpose excluded via session hint).
Onboarding becomes 2 steps driven by a bounded trusted catalogue callable
(`getOnboardingCatalogue`), with backend board/grade/stream association validation when
the catalogue is non-empty and the legacy config fallback when it is empty. Parent
self-service signup UI is deferred while all consent records, the state machine, rules
helpers, and the synthetic fixture stay intact for existing accounts.

**Consequences:** No schema migration or rules change; new `users` fields are additive.
Established accounts are untouched. Adult confirmation remains a declaration (not age
proof) � Console/provider controls stay a launch requirement. Catalogue reads are bounded
scans until indexed queries ship at deploy time.

## ADR-041 � Student learning serves published revisions through one authorized backend module (Phase 6)

**Date:** 2026-12-15
**Status:** Accepted (owner-directed)

**Context:** Published lesson bodies were not copied into the `publishedContent`
projection, student/parent roles were rejected by CMS callables, and no
progress/bookmark model existed. Phase 6 needed real learning delivery without
duplicating curriculum/CMS records or weakening review/publish gates.

**Decision:** Serve students exclusively through a new `modules/learning`
backend that re-authorizes every request (backend gate, verified/active/
provisioned, consent, completed onboarding, full academic parent chain) and
loads bodies only from the still-`published` revision referenced by the
projection. Completion is revision-bound (lesson+video required, notes
supplementary, questions withheld to Phase 7); progress/bookmarks use
deterministic transactional ids. Published revisions may be superseded by a
new draft revision without mutating the live published document.

**Consequences:** Draft edits can never leak to students; unpublish denies
immediately. Bounded equality-only scans keep Spark viable without new
composite indexes. Uploaded-file playback is emulator-only until Blaze
storage exists (honest unavailable states on Spark).
