# Requirements

**Status:** Baseline requirements. Detailed module requirements will be refined with the owner before
each implementation phase. Items are not implemented unless [PROGRESS.md](PROGRESS.md) says so.

## 1. Scope of the first public release (MVP)

| Dimension | MVP value                                                  |
| --------- | ---------------------------------------------------------- |
| Board     | CBSE                                                       |
| Classes   | 6, 7, 8                                                    |
| Subjects  | Mathematics, Science                                       |
| Languages | English, Hindi (interface and content independently)       |
| Platform  | Responsive web application; future PWA                     |
| Content   | Curated videos, original notes, human-reviewed assessments |
| Payments  | Not in MVP until Phase 8 approval                          |
| AI        | Not in MVP until Phase 9 approval                          |

The architecture must support Classes 1–12, multiple boards, academic-year versions, streams,
subjects, languages and future mobile clients. MVP limits are configuration, not architectural
ceilings.

## 2. Functional requirements

### 2.1 Identity, consent and onboarding

- FR-AUTH-01: Users can register and sign in through an approved Firebase Authentication method.
- FR-AUTH-02: A student profile records class, board, interface language and content language.
- FR-AUTH-03: Minors complete an age-appropriate parental-consent flow before personal data is
  processed beyond what is legally permitted.
- FR-AUTH-04: Parents can link to a student account through a verified invitation.
- FR-AUTH-05: Users can request account deletion and data export.
- FR-AUTH-06: Roles are assigned and enforced server-side; clients cannot grant roles.
- FR-AUTH-07: Sessions support secure sign-out and recovery.

### 2.2 Curriculum and content

- FR-CUR-01: Curriculum is organised as Board → Academic Year → Class → Stream (where applicable) →
  Subject → Chapter → Topic → Resources → Practice → Assessment.
- FR-CUR-02: Published content is filterable by board, academic year, class, subject and language.
- FR-CUR-03: A reusable concept library maps concepts to multiple curricula and difficulty levels.
- FR-CUR-04: Each topic can hold localized title, description, objectives, prerequisites, estimated
  duration, videos, notes, illustrations, practice questions and assessment references.
- FR-CUR-05: Content has a review lifecycle: draft, under review, approved, published, archived.
- FR-CUR-06: Content records source, creator, licence, attribution and embedding information.
- FR-CUR-07: Only authorized embedded videos are used; copyrighted media is not scraped or
  downloaded.

### 2.3 Learning experience

- FR-LRN-01: Students can browse their curriculum and open topic learning resources.
- FR-LRN-02: Notes and videos render responsively and accessibly.
- FR-LRN-03: Interface language and content language can differ.
- FR-LRN-04: The experience selects a theme based on class, with future class-level overrides.
- FR-LRN-05: Students can bookmark, resume and mark topics complete.
- FR-LRN-06: Recommended next steps are based on progress and assessment evidence.

### 2.4 Assessment and progress

- FR-ASM-01: Students can take practice quizzes, chapter tests and mock examinations.
- FR-ASM-02: Question types include at least single-choice, multiple-choice and numeric/short answer.
- FR-ASM-03: Answer keys are stored separately and never exposed to the client.
- FR-ASM-04: Scoring is calculated server-side with idempotent attempt submission.
- FR-ASM-05: Attempts record answers, timing, score, topic mapping and mistake metadata.
- FR-ASM-06: Students see explanations after submission where the assessment permits it.
- FR-ASM-07: Progress records mastery, completion, last activity and assessment evidence.
- FR-ASM-08: A mistake notebook groups recurring errors and links to revision content.
- FR-ASM-09: Parents and assigned teachers can view permitted progress summaries.

### 2.5 Gamification

- FR-GAM-01: XP is awarded for verified learning actions and determines levels.
- FR-GAM-02: XP is non-spendable and cannot be granted by the client.
- FR-GAM-03: GyaniCoins are a separate internal currency earned through verified achievements.
- FR-GAM-04: Coins are non-transferable, non-withdrawable and have no real-money value.
- FR-GAM-05: Badge definitions and unlock criteria are configurable.
- FR-GAM-06: Leaderboards support weekly, monthly, class, board, subject and improvement categories
  where appropriate.
- FR-GAM-07: Leaderboard identities are anonymous and age-appropriate.
- FR-GAM-08: Points are not awarded merely for watching third-party videos.
- FR-GAM-09: Repeated easy assessments have diminishing or capped rewards.
- FR-GAM-10: All awards use server transactions, idempotency keys and auditable events.

### 2.6 Premium, rewards and payments

- FR-PRM-01: Free and premium features are defined by a unified entitlement model.
- FR-PRM-02: Students can redeem earned coins for limited premium access.
- FR-PRM-03: Parents can purchase subscriptions where legally permitted.
- FR-PRM-04: Prices and redemption values are configuration, not hardcoded UI constants.
- FR-PRM-05: Payment webhooks are signature-verified and processed idempotently.
- FR-PRM-06: Entitlement expiry, renewal, cancellation and refunds are reflected accurately.
- FR-PRM-07: Payment secrets and provider payloads remain server-side.

### 2.7 Dashboards and operations

- FR-DSH-01: Student dashboard shows learning plan, progress, XP, coins and badges.
- FR-DSH-02: Parent dashboard shows linked students, consent state, progress and subscription.
- FR-DSH-03: Teacher dashboard supports assigned classes, content and assessment review.
- FR-DSH-04: Admin dashboard supports users, roles, curriculum, content, assessments, rewards,
  leaderboards, moderation and reports.
- FR-DSH-05: Reviewers can approve or reject content and translations with recorded reasons.
- FR-DSH-06: Administrative actions are audited.

### 2.8 AI features (future phase)

- FR-AI-01: AI doubt-solving is age-appropriate, curriculum-aware and safety-moderated.
- FR-AI-02: Prompts and responses are filtered for harmful, personal or inappropriate content.
- FR-AI-03: AI never receives unnecessary student PII.
- FR-AI-04: AI-generated notes, translations and questions require human review before publication.
- FR-AI-05: AI usage is rate-limited and entitlement-controlled.

## 3. Non-functional requirements

| ID     | Requirement                                                                             |
| ------ | --------------------------------------------------------------------------------------- |
| NFR-01 | Strict TypeScript; no untyped production paths.                                         |
| NFR-02 | Responsive from 320 px upward; accessible keyboard and screen-reader flows.             |
| NFR-03 | WCAG 2.2 AA target for contrast, focus, semantics and target size.                      |
| NFR-04 | Respect `prefers-reduced-motion`; no essential information conveyed only by animation.  |
| NFR-05 | Server components by default; client JavaScript only where needed.                      |
| NFR-06 | Firestore queries and indexes designed for the documented access patterns.              |
| NFR-07 | All privileged mutations validated and authorized server-side.                          |
| NFR-08 | No secrets in source, client bundles, logs or documentation.                            |
| NFR-09 | Data minimization and retention rules for minors.                                       |
| NFR-10 | Rate limiting and abuse controls on authentication, AI, attempts, rewards and payments. |
| NFR-11 | Auditability for XP, coins, entitlements, roles, consent and admin actions.             |
| NFR-12 | Loading, error and empty states for data-driven screens.                                |
| NFR-13 | Interface and content languages stored independently.                                   |
| NFR-14 | Configuration-driven curriculum and business rules.                                     |
| NFR-15 | Stable package versions with checked peer compatibility.                                |
| NFR-16 | Tests for important business logic, security rules and critical user journeys.          |
| NFR-17 | No behavioural advertising to children.                                                 |
| NFR-18 | Account deletion and data export supported before public launch.                        |

## 4. Role permission summary

| Capability                | Student | Parent | Teacher  | Reviewer | Admin  |
| ------------------------- | :-----: | :----: | :------: | :------: | :----: |
| View own learning content |   Yes   |   No   |   Yes    |   Yes    |  Yes   |
| Submit assessment         |   Yes   |   No   |    No    |    No    |   No   |
| View own progress         |   Yes   | Linked | Assigned |    No    |  Yes   |
| Manage consent            | Limited |  Yes   |    No    |    No    |  Yes   |
| Create/edit content       |   No    |   No   |  Draft   |   Yes    |  Yes   |
| Approve content           |   No    |   No   |    No    |   Yes    |  Yes   |
| Award XP/coins            |   No    |   No   |    No    |    No    | Server |
| Manage roles              |   No    |   No   |    No    |    No    |  Yes   |
| Manage subscriptions      |   No    |  Yes   |    No    |    No    |  Yes   |
| View audit logs           |   No    |   No   |    No    |    No    |  Yes   |

"Server" means the operation is performed by trusted backend code, never by a client write.

## 5. Out of scope until explicitly approved

- Native mobile applications.
- Live video classes, chat or social feeds.
- School ERP and institutional data exchange.
- Advertising and sponsored content.
- International curricula and non-Indian payment methods.
- AI-generated content published without review.
- Production deployment, billing and domain configuration.

## 6. Acceptance criteria for the foundation phase

- Documentation and `AGENTS.md` exist and accurately separate planned, proposed and implemented work.
- Next.js, TypeScript, Tailwind, ESLint, Vitest and Prettier are configured.
- The app shell renders a temporary development landing page.
- Grade-to-theme mapping is exhaustive and tested for valid and invalid grades.
- MVP scope, boards, grades and languages are configuration-driven.
- `.env.example` contains placeholders only; `.env.local` is ignored.
- Git is initialized for the project, with secrets and build artifacts ignored.
- Lint, typecheck, tests and production build are run and reported honestly.

## 7. Pending legal and product decisions

See [SECURITY.md](SECURITY.md#14-unresolved-legal-and-privacy-questions) and
[PROJECT_CONTEXT.md](PROJECT_CONTEXT.md#7-decisions-awaiting-owner-approval). These are launch
blockers, not optional polish.
