# Testing Strategy

**Status:** Phase 2 has Vitest unit tests for the grade-to-theme mapping and emulator-backed tests for
Firestore/Storage rules, two callable functions and seed/reset safety. Component, E2E, accessibility,
performance and production security tests remain planned for later phases.

## 1. Principles

- Test business logic where mistakes are expensive: scoring, consent, rewards, entitlements, roles and
  authorization.
- Never use real student data. Use synthetic fixtures with clearly fake IDs and `.test` email domains.
- Prefer deterministic tests; control time and randomness explicitly.
- Test both allowed and denied paths for security rules.
- Do not label a feature tested because the happy path renders.
- Keep the suite fast enough to run on every change; move slow tests to a separate stage.

## 2. Test pyramid

```text
                 ┌─────────────────────┐
                 │ E2E / journey tests │  Few, critical flows
                 ├─────────────────────┤
                 │ Integration tests   │  Emulator, functions, rules
                 ├─────────────────────┤
                 │ Component tests     │  Accessibility and states
                 ├─────────────────────┤
                 │ Unit tests          │  Pure logic, validation, mapping
                 └─────────────────────┘
```

## 3. Tooling

| Layer                | Tool                                      | Status                        |
| -------------------- | ----------------------------------------- | ----------------------------- |
| Unit tests           | Vitest                                    | Configured                    |
| Component tests      | Vitest + Testing Library                  | Planned                       |
| Firebase rules tests | `@firebase/rules-unit-testing` + emulator | Implemented                   |
| Function integration | Firebase Emulator Suite                   | Implemented for two callables |
| End-to-end           | Playwright                                | Planned                       |
| Accessibility        | axe-core / Playwright + manual audit      | Planned                       |
| Performance          | Lighthouse / Web Vitals                   | Planned                       |
| Security scanning    | Dependency audit + secret scan            | Planned                       |

## 4. Current automated tests

`tests/themes/grade-theme.test.ts` covers:

- All 12 grades map to the expected theme.
- Every grade is covered by exactly one theme range.
- Theme ranges agree with the explicit map.
- Numeric strings from forms are accepted.
- Invalid numbers, non-numeric strings, null, undefined, objects, arrays and booleans are rejected.
- `getThemeForGrade` returns the full definition.
- Type guards behave correctly.

Command:

```bash
npm run test
```

## 5. Planned unit-test targets

- Configuration invariants: no duplicate board/grade/language IDs; MVP values reference enabled
  entries; theme ranges do not overlap.
- Consent state machine: pending → granted → withdrawn/expired, invalid transitions rejected.
- Parent-link lifecycle: invite → accept → revoke; duplicate/expired invites rejected.
- Attempt scoring: correct/incorrect, partial credit, numeric tolerance, missing answers, timeouts,
  duplicate submissions.
- XP/coin awards: idempotency, caps, diminishing returns, reversal semantics, balance reconciliation.
- Badge criteria: deterministic unlocking once, retroactive policy.
- Entitlement calculation: active subscription, reward access, expiry, overlap, revocation.
- Reward redemption: insufficient balance, per-user limit, stock, idempotent replay.
- Subscription state mapping from provider events.
- Input schemas: grade, board, language, locale, file metadata, search pagination.
- Content lifecycle: only approved content can publish; self-approval requires the verified active Super Admin exception, quality confirmation and reason.
- Mistake notebook grouping and revision recommendation rules.
- AI moderation routing and rate-limit decisions (with mocked provider).

## 6. Firebase emulator tests

Implemented in Phase 2. `npm run test:firebase` builds the Functions package, starts Auth, Firestore,
Storage and Functions, then runs Vitest with `vitest.firebase.config.mts`.

Current coverage — 4 files, 36 tests:

- `firestore.rules.test.ts` (19): published/draft curriculum, self and cross-student access, parent
  and teacher relationships, role escalation, XP/coin ledgers, entitlements, leaderboards, answer
  keys, audit logs and platform settings.
- `storage.rules.test.ts` (9): public curriculum reads, denied uploads, private student files, drafts,
  premium media and unapproved paths.
- `functions.integration.test.ts` (3): unauthenticated `healthCheck`, unauthenticated rejection and
  safe caller context.
- `emulator-guard.test.ts` (5): production rejection, non-demo project rejection, emulator flag and
  loopback-host enforcement.

Still required before production Firebase work:

- Rules tests for every future collection and relationship type.
- List-query tests that must satisfy rule filters.
- Batch/transaction abuse and quota/rate-limit tests.
- App Check attestation and enforcement tests.
- Signed-URL authorization and revocation tests.
- Callable idempotency, validation, authorization and audit tests for each business function.
- Transactional flows: attempt scoring → progress → XP → badge; redemption → coins → entitlement.

Every rule branch should have at least one allow and one deny test.

## 7. End-to-end journeys (critical)

1. New student onboarding with consent and language selection.
2. Student opens a topic, completes practice and sees progress.
3. Wrong answers appear in the mistake notebook and revision recommendation.
4. Attempt replay does not duplicate XP/coins.
5. Parent links to a student, views a progress summary and manages consent.
6. Parent purchases a subscription (test provider sandbox only).
7. Student redeems a reward and receives an entitlement.
8. Teacher creates a draft; reviewer approves; admin publishes.
9. Admin suspends a user and the session loses access.
10. Account deletion removes access and follows the retention policy.

Run E2E against emulators and synthetic data, never production.

## 8. Component and accessibility tests

- Header/footer/navigation keyboard operation.
- Form labels, error messages and focus management.
- Loading, empty, error and partial states.
- Theme variants at representative grades.
- Reduced-motion behaviour.
- Contrast checks in every theme.
- Screen-reader announcements for async results.
- Target size and zoom at 200%.

## 9. Performance testing

- Core Web Vitals budgets for landing, dashboard and topic pages.
- Large chapter/topic lists and leaderboard pagination.
- Bundle growth after adding client components.
- Firestore query cost and index usage.
- Image/video embed impact on low-end mobile devices.
- AI response latency and timeout behaviour.

Budgets will be set with the owner before Phase 10.

## 10. Security testing

- Firestore/Storage rules matrix.
- Authorization bypass attempts with modified client payloads.
- Answer-key access attempts.
- Idempotency/replay attempts on rewards, payments and attempts.
- Rate-limit and quota behaviour.
- Dependency audit and secret scanning.
- Prompt-injection and unsafe-output tests for AI.
- Webhook signature/replay tests.

## 11. Test data policy

- Use IDs such as `demo_user_001`, `demo_parent_001` and `demo_admin_001`.
- Use `example.test` email addresses.
- Never copy production exports into development.
- Seed scripts must be idempotent and limited to emulators.
- Scrub screenshots and logs before sharing.

## 12. CI quality gates (planned)

Every pull request:

1. Format check.
2. Lint.
3. Typecheck.
4. Unit tests.
5. Production build.
6. Rules tests once Firebase exists.
7. Dependency/secret scan.

Main branch additionally runs E2E and accessibility checks once those layers exist.

## 13. Phase 1 validation record

See [PROGRESS.md](PROGRESS.md) for the exact commands and results from this phase. A check is only
marked passing after it runs in the project workspace.
