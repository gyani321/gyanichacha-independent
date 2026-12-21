# Roadmap

Phase 12 · Android and iOS share one Flutter student client. Track local verification and native blockers in the [Phase 12 report](PHASE_12_REPORT.md). No approval for subsequent development, AI 9.2 or 9.3, or store release.

## Phase 11 · Production readiness

The current milestone covers local launch engineering and owner-controlled release gates. Earlier stop-before-11 instructions are historical. Real AI phases 9.2 and 9.3 remain deferred. Stop before Phase 12. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

The owner deferred Phases 9.2 and 9.3 and approved [Phase 10](PHASE_10_REPORT.md) directly after 9.1. Production scheduling and delivery depend on separate infrastructure and privacy approvals. Stop before Phase 11.

## Phase 9.1 · Curriculum tutor

The owner approved the [Phase 9.1 local foundation](PHASE_09_TRACKER.md) after Phase 8.3. Phase 9.2 requires [separate decisions](AI_PROVIDER_INTEGRATION_GUIDE.md). No provider activation or live rollout.

## Phase 8.3 · Direct publishing, editing and moderation

The approved local scope covers contributor publication grants, direct publication, editing in place, private updates, version history, student reports and administrative holds. See [tracker](PHASE_08_TRACKER.md) and [release instructions](PHASE_08_3_REPORT.md). Hosted acceptance is an owner step. Phase 9 remains planned and unstarted. No AI, provider activation or deployment is included here.

## Phase 8.2 · Local payment infrastructure

Local checkout, verified event handling, membership periods, coupon controls and billing history are in scope. Provider onboarding, Razorpay integration and live payments remain separate. Phase 9 has not started.

## Phase 8.1 · Membership and entitlements

Phase 8.1 covers configurable plans, educational unlocks, entitlements and membership screens. See the [Phase 8 tracker](PHASE_08_TRACKER.md). Payments, live changes and Phase 9 remain outside this approval.

## Phase 7.3 · approved administration work

Local scope includes board/class setup, CMS revision recovery, question authoring and audited Super Admin self-review. See [Phase 7.3](PHASE_07_3_REPORT.md). No Phase 8 work or deployment.


**Status:** Phases 0–3 and 3.1 are complete. Phase 4B.1 (2026-12-11, owner-directed) prepared
live cloud integration against the owner's existing Spark project `gyanichacha-913e9` —
explicit cloud-dev mode only; nothing was deployed, no rules/indexes/functions were pushed, and
no accounts were created. Phase 2 itself created no cloud resources. Do not start Phase 4
(authentication UI) or later work without explicit owner approval. Each phase ends with a
review gate and updated documentation. See `docs/PHASE_04B1_REPORT.md`.

## Phase 0 — Project documentation and architecture

**Status:** Complete (2026-12-10)

Deliverables:

- Vision, context, requirements, features and architecture documents.
- Proposed database schema, security, content, API and testing documents.
- Roadmap, progress, decisions, changelog and known issues.
- `AGENTS.md` for future AI agents.

Exit gate: documentation accurately separates planned, proposed, implemented and tested work; owner
accepts the architecture.

## Phase 1 — Next.js initialization and project foundation

**Status:** Complete (2026-12-10)

Deliverables:

- Next.js App Router project with strict TypeScript and Tailwind CSS.
- ESLint, Prettier, Vitest and npm scripts.
- `src/` structure, import alias and configuration layer.
- Grade, board, language and MVP-scope configuration.
- Four theme definitions and tested grade-to-theme mapping.
- Temporary development landing page with error/not-found states.
- `.env.example`, `.gitignore` and Git repository.
- Validation: lint, typecheck, unit tests and production build.

Exit gate: all checks pass or blockers are documented; owner approves Phase 2.

## Phase 2 — Firebase configuration, emulator setup and security rules

**Status:** Complete for the approved emulator-first scope (2026-12-10). No live Firebase project,
billing or deployment.

Goals:

- Create/configure the Firebase project with owner approval (no billing).
- Emulator Suite for Auth, Firestore, Storage and Functions.
- Environment separation and App Check planning.
- Deny-by-default Firestore and Storage rules.
- Rules tests for allow/deny cases.
- Initial indexes from real query patterns.
- Admin SDK isolation and secret handling.

Delivered:

- Firebase client and Admin SDK foundations with lazy environment resolution.
- Emulator Suite for Auth, Firestore, Functions, Storage and UI under `demo-gyanichacha`.
- Deny-by-default rules and 36 emulator tests covering allow/deny cases.
- Two foundational callables: `healthCheck` and `getAuthenticatedContext`.
- Deterministic synthetic seed and guarded reset scripts.
- Optional App Check foundation, not enforced.
- Index proposals and detailed setup, emulator and rules documentation.

Still deferred: live project creation, billing, rule/index deployment, App Check registration and
enforcement, and all business functions.

Exit gate: emulator tests pass; no client-writable ledgers, keys or roles; owner reviews rules. The
emulator portion of this gate is met. Live-project review remains pending.

## Phase 3 — Brand identity, design tokens and four UI systems

**Status:** Complete (2026-12-10, owner-approved). Provisional brand pending final owner approval.

Delivered:

- Provisional brand identity: palette, Plus Jakarta Sans/Inter/Noto Sans Devanagari typography,
  original open-book-and-star logo and “Chacha” mascot SVG assets, generated by
  `scripts/generate-brand-assets.mjs` (`docs/BRAND_GUIDELINES.md`).
- Semantic design tokens and a reusable component set (`docs/DESIGN_SYSTEM.md`); shadcn/ui, Lucide,
  Framer Motion and Storybook deliberately not adopted.
- Four theme presentation configurations behind one grade-mapping engine
  (`docs/THEME_ARCHITECTURE.md`), plus localized public landing page and read-only previews for
  Classes 1–12 (`/preview`, `/preview/class/[grade]`) in English and Hindi.
- Accessibility (WCAG 2.2 AA target), reduced-motion support, SEO foundation, 30 new unit tests
  (65 total), screenshots in `docs/screenshots/phase3/`, and `docs/PHASE_03_REPORT.md`.

Exit gate: accessible, consistent theme system reviewed by owner; no business logic duplicated.
Owner brand approval is still pending; no business logic was duplicated (previews are synthetic).

## Phase 4B.1 — Live Firebase integration preparation

**Status:** Complete (2026-12-11, owner-directed). No deployment.

Delivered:

- Owner's live Spark project `gyanichacha-913e9` verified read-only (CLI): web config retrieved,
  default Firestore database present. Nothing created, billed or deployed by this work.
- Two explicit dev modes on port 3001 (never simultaneously): `npm run dev:local` (emulator,
  default, `demo-gyanichacha`) and `npm run dev:cloud` (explicit `NEXT_PUBLIC_FIREBASE_CLOUD_DEV`,
  project-locked; Auth + Firestore only). No silent fallback; conflicting flags are rejected.
- Cloud Storage/Functions remain deferred (unavailable in cloud-dev mode); Analytics never
  initialized (measurementId preserved only).
- Diagnostics page reports mode/project/init/network outcome distinctly; still 404 in production.
- Competitive-examination expansion documented for the future (below) — not implemented.

Exit gate: emulator mode re-verified (probe + 37 emulator tests); cloud read correctly returns
permission-denied before any rules deployment (expected, not a failure). Owner actions pending:
approve rules/index deployment, Admin credential approach (ADC), App Check, auth providers.

## Phase 4B.6 — Security validation and cloud readiness

**Status:** Complete (2026-12-11). Audit only + targeted fixes; nothing deployed.

Delivered: full security audit (`docs/SECURITY_AUDIT.md`) — no critical/high defects in the
emulator system; security headers (CSP et al.) and server-only account/profile creation
fixed and regression-tested; dependency audit (production clean, dev-tree findings
documented, no force-fixes); cloud readiness plan comparing emulator-first vs Blaze
deployment vs external backend (`docs/CLOUD_DEPLOYMENT_PLAN.md`, current architecture
recommended). Exit gate: Phase 4 local development accepted; **production remains blocked**
on deployment approvals, real guardian verification/legal review, App Check, ADC, and
session-revocation design. Git/GitHub setup is a post-phase owner action (no init/commit
performed in 4B.6).

## Phase 4 — Authentication, parental consent and onboarding

**Status:** Emulator foundations complete via 4B.2–4B.5 (auth, provisioning, consent,
onboarding, protected dashboards); production Phase 4 (cloud deployment, real guardian
verification, minor onboarding) not started and requires explicit owner approval

Goals:

- Firebase Auth integration and session handling.
- Age-appropriate onboarding.
- Verified parent/guardian linking.
- Versioned consent and withdrawal.
- Role assignment and authorization baseline.
- Account settings, privacy controls and deletion request flow.

Exit gate: consent and authorization flows tested, including denied paths; legal review of consent
method completed.

## Phase 5 — Admin portal and curriculum content management

**Status:** In progress — 5A admin foundation, 5B curriculum structure, stabilization
5B.1A–5B.1E and cloud staging readiness 5B.1F complete (v0.11.0, 2026-12-12; nothing deployed
to cloud); chapters/topics/content and publishing not started

Goals:

- Board/year/class/subject/chapter/topic/concept CMS.
- Content asset metadata and review workflow.
- Source/licence records and publication states.
- Role-protected admin and reviewer interfaces.
- Audit logs for content actions.
- Search/filter and pagination.

Exit gate: an authorized reviewer can take approved content through the full lifecycle with audit.

## Phase 5J — Real Firebase Spark integration & Blaze preparation

**Status:** Code implementation complete 2026-12-13 (owner-directed; Blaze postponed — ₹3,000 prepayment). Real Auth + Firestore client on the existing Spark project; capabilities fail closed for Functions/Storage; gate split, asia-south1 preparation, dry-run cloud tools done. **Not deployed; no billing; manual Task-13 battery pending owner Console setup.** See `docs/PHASE_05J_REPORT.md`. Phase 6 still requires separate owner approval.

## Phase 5J.2 — Simplified Academic Management & Curriculum Explorer

**Status:** Complete 2026-12-13 (owner-directed UX restructuring). Seven academic sidebar entries collapsed to Educational Boards + Curriculum Explorer; legacy routes preserved; explorer reuses all existing trusted callables (plus optional server-validated chapter `subjectId` and stronger import dry-run); environment badge derived from verified runtime mode; `dev:cloud` loopback-only. Verified: unit 176/176 · targeted Firebase 20/20 · browser drive 19/19 · build. No cloud mutations, Blaze or deploys. See `docs/PHASE_05J2_REPORT.md`. Phase 6 still requires separate owner approval.

## Phase 5J.3 — Academic Management UX Redesign & Persistence Fix

**Status:** Complete 2026-12-14 (owner-directed). Root cause of invisible cloud records found and fixed in code (composite-index-dependent list queries → equality-only + in-memory sort/pagination; verified read-only on live Spark). Explorer redesigned to a full-width accordion with manual, essential-only creation flows and transactional subject/stream operations. Verified: unit 177/177 · targeted Firebase 25/25 · browser drive 21/21 · build. No cloud writes, Blaze or deploys. See `docs/PHASE_05J3_REPORT.md`. Phase 6 still requires separate owner approval.

## Phase 5J.1 — Fully functional Spark backend (Next.js)

**Status:** Implementation complete 2026-12-13 (owner-directed). Trusted Next.js API transport reuses canonical handlers on Spark for staging-gated adult/admin/CMS journeys; storage-dependent features remain Blaze-only. Live cloud journeys pending owner ADC + membership/reference approvals. See `docs/PHASE_05J1_REPORT.md`. Phase 6 still requires separate approval.

## Phase 5J.4 — Unified admin UX & Content Studio

**Status:** Complete 2026-12-15 (owner-directed). Sidebar regrouped to WORKSPACE/MANAGEMENT/TOOLS; Content Studio unifies content creation/library; Question Bank tabs; unified Review & Publish; contributor scope picker; Users & Access tester management (new audited callables, allowlist 80); actionable overview; Import & Export workspace. Verified: unit 177/177 · Firebase 35/35 · build · browser evidence across split drives. No cloud writes/deploys. See `docs/PHASE_05J4_REPORT.md`.

## Phase 5J.5 — Simplified authentication & onboarding

**Status:** Complete 2026-12-15 (owner-directed, after `docs/AUTH_AND_ONBOARDING_AUDIT.md`). Single adult-confirmation checkbox registration (no eligibility cards/confirm/remember), login without eligibility gate, verification-failure surfacing, intent-gated automatic adult provisioning (server `adultConfirmed`, claim-converging, contributor-excluded), cloud awaiting-approval UX, 2-step catalogue-driven onboarding (`getOnboardingCatalogue`, allowlist 81, backend association validation, stream only when configured, no defaults, completion → `/dashboard`), parent signup UI deferred with consent machinery retained. Verified: unit 180/180 · Firebase targeted 26/26 · drives 7/7 + 15/15 + 10/10 · build. No cloud writes/deploys/commits. See `docs/PHASE_05J5_REPORT.md`. Phase 6 still requires separate owner approval.

## Phase 6 — Student dashboard and learning platform

**Status:** Not started

Goals:

- Personalized dashboard.
- Topic learning pages, videos and notes.
- Interface/content language switching.
- Progress, bookmarks and resume.
- Loading/error/empty states.
- First real content for CBSE Classes 6–8.

Exit gate: a student can complete a topic end to end on mobile and desktop.

## Phase 6 — Complete functional student learning system

**Status:** Complete 2026-12-15 (owner-directed; Phase 5K folded in as regression scope). Authorized student learning backend (14 callables, allowlist 95): eligible subjects/chapters/topics, published-only content delivery from published revisions, progress/bookmarks/continue-learning/activity with a documented completion model. All four grade themes now render real backend data (no fictional XP/coins/mastery); subjects/chapters/topics hierarchy, integrated workspace (safe lesson blocks, YouTube nocookie embeds, emulator-only signed file access with honest Spark storage states), bookmarks, and measured-only study time. Admin→student lifecycle verified by integration test (create→review→approve→publish→learn→bookmark→complete→revise→republish→unpublish). Verified: unit 183/183 · learning integration 5/5 · drives learning 15/15, auth 15/15, onboarding 7/7, parent 10/10 · build ✓. No Blaze/deploy/cloud writes/commits. See `docs/PHASE_06_REPORT.md`. Phase 7 still requires separate owner approval.

## Phase 6.1 — Hosted Spark MVP release (Render, pre-Blaze demo)

**Status:** Release candidate complete 2026-12-15; **stopped at the owner deployment-approval checkpoint** (no commit/push/deploy/DNS/IAM changes made by agent). Hosted runtime (`build:hosted`/`start:hosted`, fail-closed launcher, `/api/health`, `render.yaml`, env template), CMS cold-load regression fixed (13/13), production CSP YouTube fix. Verified locally: hosted build ✓, health/backend 200s against the real project (read-only), ~130 MB RSS (fits Render Free for demo traffic). Remaining owner actions: commit/push → least-privilege service account + Render secret file → create Render service → Firebase authorized domains → deployed-rules comparison (CLI export blocked 403; indexes verified empty) → demo content → verify on onrender.com → custom domain. See `docs/MVP_RELEASE_TRACKER.md` + `MVP_SPARK_DEPLOYMENT_GUIDE.md`. Blaze activation follows only after client approval (`MVP_KNOWN_LIMITATIONS.md`).

## Phase 6.3B — Complete platform UI/UX redesign

**Status:** Complete locally 2026-12-18 (presentation only; pending owner commit + Render redeploy). Cohesive platform-wide redesign on the 6.3A design system: compact public/auth shells, student sidebar application shell, theme-density dashboard grids, learning-workspace breadcrumb, dedicated Contributor Studio shell. Verified: lint/typecheck ✓ · unit 187/187 ✓ · `build:hosted` 183 pages ✓ · browser screenshots `docs/screenshots/phase6-3b/`. See `docs/PHASE_06_3B_REPORT.md`. No Phase 7 work started.

## Phase 7 — Assessment engine, progress tracking and gamification

**Status:** Implemented locally with focused verification. See [Phase 7 report](PHASE_07_REPORT.md) for remaining coverage and release limits.

Goals:

- Question bank and private keys.
- Practice, chapter tests and attempts.
- Server scoring and idempotent submission.
- Progress and mastery model.
- XP, coins, badges and levels.
- Leaderboards with anonymous identities and age controls.
- Anti-farming and audit rules.

Exit gate: scoring and reward ledgers are correct under replay, failure and concurrency tests.

## Phase 8 — Premium membership, rewards and payments

**Status:** Phases 8.1 and 8.2 implemented locally. Razorpay remains proposed and requires separate owner approval.

Goals:

- Entitlement model and feature gates.
- Reward catalogue and coin redemption.
- Future Razorpay test-mode integration after separate approval.
- Subscription management and webhook verification.
- Parent-controlled purchase flow.
- Pricing/reward configuration.
- Refund/cancellation policy implementation.

Exit gate: payment and entitlement tests pass; owner approves pricing and legal terms.

## Phase 9 — AI tutor, adaptive learning and study planning

**Status:** Not started

Goals:

- Gemini integration with server-side keys.
- Curriculum-grounded doubt solving.
- Safety, moderation and rate limits.
- Adaptive recommendations from mistakes/mastery.
- Personalized study planner.
- AI content workflow with human review.

Exit gate: safety review, cost controls and content review process approved.

## Phase 10 — Testing, security review, accessibility and performance

**Status:** Not started

Goals:

- Full unit/integration/E2E coverage for critical journeys.
- Firestore/Storage rules audit.
- Accessibility audit (WCAG 2.2 AA target).
- Performance budgets and optimization.
- Dependency/secret scans.
- Incident response and operational runbooks.
- Data retention/deletion verification.

Exit gate: no unresolved launch-blocking security, privacy or accessibility findings.

## Phase 11 — Production deployment and domain configuration

**Status:** Not started; requires explicit approval

Goals:

- Production Firebase project and least-privilege credentials.
- Hosting/domain configuration for `gyanichacha.com`.
- App Check enforcement.
- Monitoring, alerts, backups and budget alerts.
- Privacy policy, terms, grievance contact and consent notices.
- Staged rollout and rollback plan.

Exit gate: owner signs off after legal/privacy review and a production readiness checklist.

## Phase 12 — Flutter mobile application

**Status:** Not started

Goals:

- Shared API/callable contracts.
- Mobile authentication and consent.
- Offline-aware learning where appropriate.
- Push notifications (FCM) with child-safe defaults.
- Store compliance and privacy disclosures.

Exit gate: mobile security/privacy review and store approval.

## Future expansion — Competitive examination programs (post-MVP, not yet approved as a phase)

Owner direction (2026-12-11): after the school-education MVP (CBSE Classes 6–8 Mathematics and
Science first), the platform may add competitive-examination preparation as separate learning
programs — **not** tied permanently to school grade or board:

- Exams: JEE Main, JEE Advanced, NEET UG; plus foundation courses.
- Cohorts: Class 11 and 12 preparation batches and dropper batches.
- Content/assessment: previous-year questions, daily practice problems, full-length mock
  examinations, exam-specific marking schemes (versioned per exam), performance analytics.
- Experience: a future **Mission Achievers** dashboard theme (grade-independent workspace).

Design constraint: model programs/courses/batches and exam-specific assessment configurations
separately from school curricula (see `docs/DATABASE_SCHEMA.md` §8). No courses, batches, fifth
theme or assessment logic are implemented yet; each needs its own owner-approved phase, content
rights review (PYQs), and server-authoritative scoring design. The school MVP scope is unchanged.

## Cross-phase rules

- Update `PROGRESS.md`, `CHANGELOG.md`, `DECISIONS.md` and `KNOWN_ISSUES.md` at each phase boundary.
- Do not deploy, enable billing or create paid resources without approval.
- Do not skip security/privacy review because a phase is "temporary".
- Keep the first public release small: CBSE, Classes 6–8, Mathematics and Science, English and Hindi.
