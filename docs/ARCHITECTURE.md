# Architecture

Phase 12 · [Flutter student client](MOBILE_ARCHITECTURE.md) consumes the existing authenticated operations. The demo launcher and disposable fixtures are separate from the website.

## Phase 11 · Production readiness

A bounded Next.js POST guard precedes verified server dispatch. The launcher supplies a staging readiness marker after offline checks. Separate localized public metadata and reduced student catalogs preserve authenticated layouts. Admin academic counts use an aggregate query and field-masked getAll. Shared handlers remain authoritative. No new provider, scheduler or deployment. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

[Reporting architecture](LEARNING_ANALYTICS_ARCHITECTURE.md) uses existing learner resolution, published curriculum, entitlement checks and grades. [Notifications](NOTIFICATION_ARCHITECTURE.md) are composed on demand. [Isolated jobs](SCHEDULING_AND_BACKGROUND_JOBS.md) exercise opt-in reporting without a deployed worker.

## Phase 9.1 · Curriculum tutor

[Tutor architecture](AI_TUTOR_ARCHITECTURE.md) extends existing learner, entitlement and publishing services with a local-only educational simulation. It adds no infrastructure or external calls.

## Phase 8.3 · Authoring and moderation

Content Studio, Question Bank, Contributor Studio and the compatible Content Moderation route share the scoped library and form components. The server modules `cms/publishing.ts`, `content.ts`, `review.ts` and `moderation.ts` enforce actor, version, scope, publication, delivery and case handling. `learning/assessment-editor.ts` resolves current question references for new assessment revisions. `assessments.ts` uses pinned references for existing attempts.

The student service reads active projections and checks academic and membership access. It never selects the highest revision number for delivery. Private work, staff comments, answer keys and report identities stay outside student projections. See the [schema](DATABASE_SCHEMA.md), [contract](API_CONTRACTS.md) and [decisions](DECISIONS.md).

## Phase 8.2 · Local payment infrastructure

[Provider-independent billing](PAYMENT_ARCHITECTURE.md) extends the trusted backend. The only provider implementation is an isolated emulator mock. No hosted webhook, payment provider SDK or new cloud dependency.

## Phase 8.1 · Membership and entitlements

[Membership](MEMBERSHIP_ARCHITECTURE.md) and [entitlement enforcement](ENTITLEMENT_SECURITY_MODEL.md) extend the trusted Next transport, CMS publications and Phase 7 reward ledger. Historical foundation status below predates these modules.

**Status:** Foundation architecture. The repository structure, configuration/theme layer and the
emulator-first Firebase foundation (client/Admin SDK boundaries, rules, two callables and tests) are
implemented. Authentication, content, assessments, gamification business logic, payments and AI remain
proposed designs for later phases. No live Firebase project is deployed.

## 1. Architectural goals

- Support Classes 1–12, multiple boards, academic years, streams, subjects and languages without a
  rewrite.
- Keep one application with four age-adaptive presentations, not four codebases.
- Make curriculum and business limits configuration-driven.
- Keep privileged state server-authoritative and auditable.
- Prefer simple, observable solutions over premature complexity.
- Keep the first release small without blocking later expansion.

## 2. System context

```text
┌─────────────────────────────────────────────────────────────────────┐
│                         Next.js web application                     │
│                                                                     │
│  App Router (RSC)  ──  Feature modules  ──  UI/theme layer          │
│         │                    │                    │                 │
│         └──────────┬─────────┴──────────┬─────────┘                 │
│                    │                    │                           │
│             Firebase client SDK     Server-only services            │
│             (auth, reads)           (callable/admin operations)     │
└────────────────────┬───────────────────────────┬────────────────────┘
                     │                           │
          ┌──────────▼──────────┐     ┌──────────▼──────────┐
          │ Firebase            │     │ Cloud Functions      │
          │ Auth / Firestore /  │     │ validation, ledger,  │
          │ Storage / App Check │     │ payments, AI, admin  │
          └──────────┬──────────┘     └──────────┬──────────┘
                     │                           │
          ┌──────────▼───────────────────────────▼──────────┐
          │ External services (future, approval-gated)       │
          │ Gemini · Razorpay · YouTube embeds · FCM         │
          └──────────────────────────────────────────────────┘
```

Reads of published curriculum may go directly through the Firebase client SDK with security rules.
All sensitive writes (scores, XP, coins, entitlements, roles, consent, payments, content approval) go
through trusted backend code.

## 3. Current repository layout

```text
src/
  app/
    layout.tsx          Root layout, metadata, header/footer
    page.tsx            Temporary development landing page
    dev/firebase/       Development-only configuration diagnostics (404 in production)
    error.tsx           Route error boundary
    not-found.tsx       404 page
    globals.css         Tailwind import + global base styles
  components/
    layout/             Site header and footer
    shared/             LearningStages product component
    ui/                 Badge primitive
  config/
    app.ts              Identity and phase metadata
    boards.ts           Board definitions
    grades.ts           Class definitions
    languages.ts        Language definitions
    mvp.ts              First-release scope
    index.ts            Public config barrel
  lib/
    errors.ts           Typed application errors
    firebase/           Client, Admin, config, emulators, App Check, serializers
    validation/         Zod schemas for curriculum and account documents
    utils.ts            `cn`, grade-range formatting
  services/
    auth/               Foundational auth operations (no UI)
    curriculum/         Published curriculum reads
    storage/            Approved public file reads
    users/              Typed account/profile reads
  styles/
    tokens.css          Provisional design tokens
  themes/
    types.ts            Theme definition contract
    learning-themes.ts  Four theme definitions
    grade-theme.ts      Exhaustive mapping + runtime validation
    index.ts            Theme barrel
  types/
    domain.ts           Shared unions (Grade, BoardId, LanguageCode, ...)
    curriculum.ts       Curriculum document types
    firebase.ts         Client SDK bundle type
    user.ts             Account/profile types
functions/
  src/
    index.ts            healthCheck + getAuthenticatedContext
    config/             Runtime/environment helpers
    middleware/         Authentication and role checks
    modules/            Implemented callables
    types/              Functions-local role types
    utils/              Errors, logging, validation
scripts/
  seed-emulator.ts      Deterministic synthetic seed
  reset-emulator.ts     Guarded emulator reset
  lib/                  Emulator guard and seed data
tests/
  themes/               Vitest unit tests
  firebase/             Rules, function and guard tests
firestore.rules         Deny-by-default Firestore policy
storage.rules           Deny-by-default Storage policy
firestore.indexes.json  Composite index proposals
docs/                   Product and engineering documentation
```

Firebase configuration, Cloud Functions, `services/`, validation schemas and emulator tests now exist.
Still deferred: `features/`, `hooks/`, `messages/`, `public/assets`, Playwright tests and any future
business functions.

## 4. Planned feature-module layout

```text
src/
  features/
    auth/
    curriculum/
    learning/
    assessment/
    progress/
    gamification/
    leaderboard/
    rewards/
    subscriptions/
    ai-tutor/
  hooks/                Cross-feature client hooks
  services/             Firebase client wrappers and typed API clients
  messages/             next-intl dictionaries
  components/
    ui/                 shadcn/ui primitives
    shared/             Cross-feature presentational components
    layout/             Application chrome
```

Each feature module should own its components, hooks, types, server-callable wrappers and tests, and
expose a narrow public API through an `index.ts`. Avoid a global dumping ground.

## 5. Rendering and data flow

- **Server Components by default.** Pages and layouts fetch read-only data on the server where
  possible.
- **Client Components only when required** for interaction, browser APIs, forms or subscriptions.
- **Server Actions / route handlers** are appropriate for form mutations that do not need Firebase
  callable semantics. Privileged operations should still validate authorization server-side.
- **TanStack Query** is planned for client-side asynchronous data where caching, retries and
  invalidation are useful. Do not mirror server state into Zustand.
- **Zustand** is planned only for local UI/session state that genuinely needs a global client store.
- **Firebase client SDK** is used for emulator-connected client initialization and is the planned path
  for authentication state and rules-protected reads. Do not place Admin SDK code in client bundles.

Proposed read path for a topic:

```text
Route /learn/[board]/[grade]/[subject]/[chapter]/[topic]
  → server resolves published curriculum by IDs + locale
  → renders RSC shell
  → client player/practice components hydrate only where needed
```

## 6. Configuration and environment

- `src/types/domain.ts` defines compile-time unions.
- `src/config/*` defines runtime metadata: grades, boards, languages, MVP scope, app identity.
- `src/themes/*` defines age-adaptive presentation metadata and mapping.
- `.env.example` is the committed template; `.env.emulator.example` documents synthetic emulator values;
  `.env.local` is local-only and ignored.
- Public Firebase configuration uses `NEXT_PUBLIC_*`; Admin credentials, AI keys and payment secrets
  remain server-only.
- Firebase is emulator-first. Client initialization is lazy and browser-only; Admin initialization is
  guarded by `server-only`. The demo project `demo-gyanichacha` is rejected outside emulator mode.

Invalid or missing profile grades must be handled by onboarding, not by guessing a theme. The
mapping function throws on invalid input; route and form boundaries are responsible for validating
before calling it.

## 7. Curriculum and content model

The conceptual hierarchy is:

```text
Board
 → Academic Year
 → Class
 → Stream (where applicable)
 → Subject
 → Chapter
 → Topic
 → Learning Resources
 → Practice Questions
 → Assessment
```

A reusable **concept library** sits alongside the hierarchy. Topics reference concepts; concepts can be
referenced by topics in multiple boards, classes and difficulty levels. Detailed fields, indexes and
permissions are in [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

Content lifecycle:

```text
draft → under review → approved → published → archived
```

Only published, enabled content is publicly readable. Review metadata is immutable history, not a
single mutable status field.

## 8. Authentication and authorization

Planned approach:

- Firebase Authentication for identity.
- Custom claims for coarse roles (`student`, `parent`, `teacher`, `reviewer`, `admin`) and account
  status.
- Fine-grained Firestore/Storage rules for ownership and linked relationships.
- Cloud Functions / server code re-check authorization for every privileged mutation. Client role
  checks are presentation only.
- Admin SDK credentials exist only in trusted server environments.
- App Check on client requests once configured.

A parent link, consent state and entitlement are explicit records, not inferred from UI state.

## 9. Assessment and gamification

- Question content and answer keys are separate documents. Keys are never client-readable.
- Attempt submission is a callable/server operation that:
  1. Validates the user, quiz availability and attempt limits.
  2. Checks App Check and idempotency key.
  3. Scores answers on the server.
  4. Writes the attempt and progress updates transactionally.
  5. Emits XP/coin/badge events through server-controlled rules.
- XP and coin ledgers are append-only and idempotent. Balances may be denormalized for display but are
  reconciled from the ledger.
- Badge unlock criteria live in configuration/backend, not in client code.
- Leaderboards are derived snapshots with anonymous identities; they are not a source of truth for
  rewards.

## 10. Entitlements and payments

A single `entitlements` model decides access:

```text
subscription ─┐
reward redemption ─┼→ entitlement (feature set, validFrom, validUntil, status)
admin grant ────┘
```

Prices, plan IDs, reward costs and feature flags are configuration documents or environment-specific
settings, not hardcoded constants. Razorpay webhooks are signature-verified, idempotent and processed
server-side. No card data is stored.

## 11. Internationalization

Implemented in Phase 3 with `next-intl` 4.17.2:

- Interface language (navigation, labels, errors) in English and Hindi via `messages/en.json` and
  `messages/hi.json`, `localePrefix: "always"`, `NEXT_LOCALE` cookie, `src/proxy.ts`.
- Static rendering under `cacheComponents` resolves locale from `next/root-params`
  (`src/i18n/request.ts`); unknown locales 404.
- Content language (notes, questions, explanations) remains a separate future concern; Hindi lesson
  content is planned, not implemented. Interface/content preferences are still designed to be stored
  independently on the student profile in a later phase.
- Locale-aware formatting uses the `Asia/Kolkata` time zone in the request config.

## 12. Theme system

One application, four presentation configurations:

- `little-explorers` (Classes 1–3)
- `young-explorers` (Classes 4–6)
- `knowledge-champions` (Classes 7–9)
- `future-achievers` (Classes 10–12)

`src/themes/grade-theme.ts` maps grades exhaustively and validates input. Shared components accept
presentation tokens/variants; theme-specific components should be the exception. Future class-level
overrides can be layered on top without changing business logic. See
[UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md).

## 13. Security and observability

- Deny-by-default rules; public reads limited to published content.
- Audit logs for admin, consent, role, ledger and payment actions.
- Server-side validation and rate limiting.
- Structured logging with PII redaction.
- Error monitoring and performance metrics in a later phase, with child-data safeguards.
- Detailed threat model and unresolved legal questions: [SECURITY.md](SECURITY.md).

## 14. Testing

- Vitest unit tests for pure logic (current).
- Firebase Emulator Suite tests for rules, two callables and script safety (current).
- Playwright for critical journeys (Phase 10, or earlier if approved).
- Security-rules tests for every collection and privileged callable.
- Accessibility and performance checks before production.

See [TESTING_STRATEGY.md](TESTING_STRATEGY.md).

## 15. Scalability decisions

- Firestore documents are designed around query patterns, not relational joins.
- Denormalize display summaries where reads dominate, but keep ledgers authoritative.
- Use collection group queries only with deliberate indexes.
- Avoid unbounded arrays; cap embedded lists and move history to subcollections/ledgers.
- Paginate leaderboards, content lists and audit logs.
- Use Cloud Functions for cross-document transactions and external service calls.
- Keep content assets in Cloud Storage; Firestore stores metadata and references.

## 16. Current phase boundaries

Implemented: foundation shell, configuration and mapping tests, emulator-first Firebase SDK
boundaries, deny-by-default rules, two minimal callables, synthetic seed/reset tooling and
emulator-backed tests.

Not implemented: live Firebase project, deployment, authentication flows, production content,
assessments, gamification business logic, payments, AI, PWA and analytics. Do not treat proposed
diagrams in this document as existing integrations.
