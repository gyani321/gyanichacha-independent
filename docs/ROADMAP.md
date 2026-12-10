# Roadmap

**Status:** Phase 0 and Phase 1 are the only approved phases. Do not start Phase 2 or later without
explicit owner approval. Each phase ends with a review gate and updated documentation.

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

**Status:** Not started; awaiting approval

Goals:

- Create/configure the Firebase project with owner approval (no billing).
- Emulator Suite for Auth, Firestore, Storage and Functions.
- Environment separation and App Check planning.
- Deny-by-default Firestore and Storage rules.
- Rules tests for allow/deny cases.
- Initial indexes from real query patterns.
- Admin SDK isolation and secret handling.

Exit gate: emulator tests pass; no client-writable ledgers, keys or roles; owner reviews rules.

## Phase 3 — Brand identity, design tokens and four UI systems

**Status:** Not started

Goals:

- Brand palette, typography, logo direction and mascot identity (owner-approved).
- shadcn/ui foundation and component inventory.
- Semantic design tokens shared across four themes.
- Theme presentation configs (not four apps).
- Accessibility and reduced-motion variants.
- Storybook or equivalent component review (if approved).

Exit gate: accessible, consistent theme system reviewed by owner; no business logic duplicated.

## Phase 4 — Authentication, parental consent and onboarding

**Status:** Not started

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

**Status:** Not started

Goals:

- Board/year/class/subject/chapter/topic/concept CMS.
- Content asset metadata and review workflow.
- Source/licence records and publication states.
- Role-protected admin and reviewer interfaces.
- Audit logs for content actions.
- Search/filter and pagination.

Exit gate: an authorized reviewer can take approved content through the full lifecycle with audit.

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

## Phase 7 — Assessment engine, progress tracking and gamification

**Status:** Not started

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

**Status:** Not started

Goals:

- Entitlement model and feature gates.
- Reward catalogue and coin redemption.
- Razorpay integration in test mode.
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

## Cross-phase rules

- Update `PROGRESS.md`, `CHANGELOG.md`, `DECISIONS.md` and `KNOWN_ISSUES.md` at each phase boundary.
- Do not deploy, enable billing or create paid resources without approval.
- Do not skip security/privacy review because a phase is "temporary".
- Keep the first public release small: CBSE, Classes 6–8, Mathematics and Science, English and Hindi.
