# Features

**Status key**

- **Implemented** — present in this repository and validated in the current phase.
- **Planned** — approved direction with a roadmap phase, not built.
- **Proposed** — architectural placeholder or product idea awaiting approval.
- **Deferred** — intentionally outside the current horizon.

Only items marked **Implemented** are present and validated. Phase 2 added the emulator-first Firebase
foundation; business features and live cloud resources remain planned.

## Foundation and platform

| Feature                                      | Status      | Phase | Notes                                    |
| -------------------------------------------- | ----------- | ----- | ---------------------------------------- |
| Next.js App Router shell                     | Implemented | 1     | Responsive development landing page      |
| Strict TypeScript                            | Implemented | 1     | `strict: true`                           |
| Tailwind CSS                                 | Implemented | 1     | Tailwind 4 through Turbopack loader      |
| ESLint and Prettier                          | Implemented | 1     | Lint and format scripts                  |
| Vitest unit testing                          | Implemented | 1     | Grade-to-theme tests                     |
| Firebase client/Admin SDK foundation         | Implemented | 2     | Emulator-first, no live project          |
| Firebase Emulator Suite                      | Implemented | 2     | Auth, Firestore, Functions, Storage, UI  |
| Firestore/Storage security rules + tests     | Implemented | 2     | 36 emulator tests, not deployed          |
| Cloud Functions foundation                   | Implemented | 2     | `healthCheck`, `getAuthenticatedContext` |
| Synthetic emulator seed/reset                | Implemented | 2     | Guarded and development-only             |
| App Check foundation                         | Implemented | 2     | Configured, not enforced                 |
| Live Firebase project/deployment             | Planned     | 11    | Requires approval and billing review     |
| Configuration-driven MVP scope               | Implemented | 1     | `src/config/mvp.ts`                      |
| Grade, board and language configuration      | Implemented | 1     | Typed definitions                        |
| Four theme definitions + grade mapping       | Implemented | 1     | Presentation system arrives in Phase 3   |
| Error and not-found states                   | Implemented | 1     | Basic shell only                         |
| Environment template                         | Implemented | 1     | Empty placeholders, no live credentials  |
| Project documentation and agent instructions | Implemented | 0–1   | `docs/` and `AGENTS.md`                  |
| CI pipeline                                  | Proposed    | 10    | No remote or deployment configured       |
| PWA/offline support                          | Proposed    | 10–11 | Future phase                             |
| Flutter mobile applications                  | Deferred    | 12    | Future phase                             |

## Identity, consent and onboarding

| Feature                          | Status   | Phase | Notes                                             |
| -------------------------------- | -------- | ----- | ------------------------------------------------- |
| Firebase Authentication          | Planned  | 4     | SDK foundation exists; no auth UI or live project |
| Student onboarding               | Planned  | 4     | Class, board, languages                           |
| Parent/guardian accounts         | Planned  | 4     | Linked-student model                              |
| Verifiable parental consent      | Planned  | 4     | Method requires legal review                      |
| Role-based authorization         | Planned  | 2–4   | Custom claims + rules + backend checks            |
| Account deletion and data export | Planned  | 10    | Retention policy pending                          |
| Teacher accounts                 | Planned  | 5     | Assigned classes and content                      |
| School/institution onboarding    | Proposed | 8+    | Not in MVP                                        |

## Curriculum and content

| Feature                                   | Status   | Phase | Notes                                       |
| ----------------------------------------- | -------- | ----- | ------------------------------------------- |
| Board/year/class/stream/subject hierarchy | Planned  | 5     | Firestore schema proposed                   |
| Chapter and topic management              | Planned  | 5     | Review workflow                             |
| Reusable concept library                  | Planned  | 5     | Cross-curriculum mapping                    |
| Topic videos (authorized embeds)          | Planned  | 6     | YouTube IFrame API where permitted          |
| Original notes and summaries              | Planned  | 5–6   | Human-reviewed                              |
| Illustrations and downloadable resources  | Planned  | 6     | Content assets                              |
| Localized content (English/Hindi)         | Planned  | 5–6   | Interface and content languages independent |
| Content review workflow                   | Planned  | 5     | Draft → review → approved → published       |
| Content source/licence metadata           | Planned  | 5     | Required for every asset                    |
| Admin content CMS                         | Planned  | 5     | Role-protected                              |
| AI-assisted translation                   | Proposed | 9     | Human review mandatory                      |

## Learning experience

| Feature                              | Status      | Phase | Notes                                  |
| ------------------------------------ | ----------- | ----- | -------------------------------------- |
| Student dashboard                    | Planned     | 6     | Personalized                           |
| Topic learning page                  | Planned     | 6     | Videos, notes, practice                |
| Learning progress tracking           | Planned     | 6–7   | Mastery and completion                 |
| Four age-adaptive UI systems         | Planned     | 3     | Shared logic, theme presentation       |
| Automatic theme selection by class   | Implemented | 1     | Mapping only; visual themes in Phase 3 |
| Interface/content language switching | Planned     | 3–4   | next-intl                              |
| Bookmarks and resume                 | Planned     | 6     | Per-student state                      |
| Personalized recommendations         | Planned     | 9     | Evidence-based                         |
| Study planner                        | Planned     | 9     | Premium candidate                      |

## Assessment and progress

| Feature                  | Status  | Phase | Notes                                   |
| ------------------------ | ------- | ----- | --------------------------------------- |
| Practice quizzes         | Planned | 7     | Server-scored                           |
| Chapter tests            | Planned | 7     | Timed and untimed options               |
| Mock examinations        | Planned | 7–8   | Premium candidate                       |
| Multiple question types  | Planned | 7     | MCQ, multi-select, numeric/short answer |
| Private answer keys      | Planned | 2–7   | Separate `questionKeys` collection      |
| Attempt history          | Planned | 7     | Idempotent submission                   |
| Performance analysis     | Planned | 7–8   | Topic-level strengths and gaps          |
| Smart mistake notebook   | Planned | 9     | Recurring-error detection               |
| Parent progress view     | Planned | 4–7   | Consent-scoped                          |
| Teacher performance view | Planned | 5–7   | Assigned students only                  |

## Gamification

| Feature                       | Status   | Phase | Notes                                    |
| ----------------------------- | -------- | ----- | ---------------------------------------- |
| XP event ledger               | Planned  | 7     | Server-only, idempotent                  |
| Student levels                | Planned  | 7     | Derived from XP                          |
| GyaniCoins ledger             | Planned  | 7–8   | Separate from XP                         |
| Achievement badges            | Planned  | 7     | Configurable criteria                    |
| Weekly/monthly leaderboards   | Planned  | 7–8   | Anonymous display names                  |
| Improvement-based rankings    | Proposed | 8     | Requires owner approval                  |
| Age-appropriate participation | Planned  | 7–8   | Younger classes may have no public board |
| Anti-farming reward controls  | Planned  | 7     | Caps and diminishing returns             |
| Badges for Class 1–3          | Proposed | 3–7   | Personal achievements preferred          |

## Premium, rewards and payments

| Feature                     | Status   | Phase | Notes                                     |
| --------------------------- | -------- | ----- | ----------------------------------------- |
| Free/premium feature split  | Proposed | 8     | Requires owner approval                   |
| Entitlement model           | Planned  | 8     | Unified paid and reward access            |
| Reward catalogue            | Planned  | 8     | Config-driven costs                       |
| Coin redemption             | Planned  | 8     | Server transaction                        |
| Razorpay subscriptions      | Planned  | 8     | Signature verification; parent-controlled |
| Payment webhooks            | Planned  | 8     | Idempotent processing                     |
| Subscription management     | Planned  | 8     | Renewal, cancellation, refunds            |
| Reward-based premium access | Proposed | 8     | Value caps need approval                  |

## AI and personalization

| Feature                           | Status   | Phase | Notes                           |
| --------------------------------- | -------- | ----- | ------------------------------- |
| AI doubt-solving tutor            | Planned  | 9     | Gemini; safety controls         |
| Curriculum-aware answers          | Planned  | 9     | Retrieval from approved content |
| Adaptive learning recommendations | Planned  | 9     | Based on mistakes and mastery   |
| Personalized study plan           | Planned  | 9     | Premium candidate               |
| AI safety and rate limiting       | Planned  | 9     | Mandatory before launch         |
| AI content generation with review | Proposed | 9     | Never publish unreviewed        |

## Operations, security and quality

| Feature                        | Status   | Phase | Notes                        |
| ------------------------------ | -------- | ----- | ---------------------------- |
| Firestore emulator suite       | Planned  | 2     | Local development only       |
| Security rules and rules tests | Planned  | 2     | Default deny                 |
| Cloud Storage rules            | Planned  | 2     | Quarantine uploads           |
| App Check                      | Planned  | 2     | Enforce before production    |
| Audit logs                     | Planned  | 2–5   | Admin and financial events   |
| Rate limiting                  | Planned  | 4–9   | Auth, attempts, AI, payments |
| Admin dashboard                | Planned  | 5     | Role-protected               |
| Operational reports            | Planned  | 5–10  | Admin only                   |
| Accessibility audit            | Planned  | 10    | WCAG 2.2 AA target           |
| Performance optimization       | Planned  | 10    | Core Web Vitals              |
| Security review                | Planned  | 10    | Before production            |
| Production deployment          | Deferred | 11    | Requires explicit approval   |
