# API Contracts

## Phase 7.3 · CMS operations

The same callable handlers are available through the authenticated Next backend. The allowlist now includes manageContentDraft (114 operations). Existing permissions still apply.

| Operation | Contract |
| --- | --- |
| manageContentDraft | revisionId and operation (withdraw, restore, revise). Returns revisionId and draft status. The source state and academic scope are checked server-side. |
| createContentRevision | Optional subjectId and requestId (UUID). New creations bind caller and request to a deterministic ID. Identical retries return that ID. Changed payloads with a consumed ID conflict. |
| updateContentRevision | Editable revisions only. Type and curriculum stay fixed. A change returns the record to draft and clears stale review state. |
| listContentRevisions | Adds canAuthor, canReview and canPublish for menu presentation. Mutations reauthorize. |
| listReviewQueue | isOwnSubmission plus actionable identifies permitted Super Admin self-review. |
| approveRevision | revisionId, optional comment and qualityConfirmed. Both comment and true confirmation required for self-approval. |
| getOnboardingCatalogue | Configured active classes, independent of learning content. See [board setup](ACADEMIC_ONBOARDING.md). |

Unexpected internal API errors include error.reference for correlation. No backend trace should be shown. See [transition matrix](CMS_CONTENT_LIFECYCLE.md).


**Status:** Proposed contract design for future business endpoints. Phase 2 implements exactly two
foundational callables — `healthCheck` and `getAuthenticatedContext` — described in section 9. No
business callable, route handler, webhook or live Firebase integration exists. These contracts guide
later phases and must not be treated as implemented business endpoints.

## 1. Principles

- All privileged mutations are authenticated, authorized and validated server-side.
- Clients never send authoritative scores, XP, coin balances, roles, entitlement status or payment
  state.
- Mutating operations accept an `idempotencyKey`; replaying the same key returns the same result.
- Request and response payloads are validated with a schema library before use.
- Errors are stable, typed and safe to display; internal details stay in server logs.
- PII is minimised and never placed in URLs or client logs.
- App Check is required on client-callable endpoints once configured.
- Contracts are versioned when a breaking change is unavoidable; additive changes are preferred.

## 2. Transport choices

| Use case                                  | Transport                         |
| ----------------------------------------- | --------------------------------- |
| Auth-sensitive business mutation          | Firebase Callable Function        |
| Payment provider callback                 | HTTPS function (provider webhook) |
| Scheduled reconciliation                  | Cloud Scheduler → function        |
| Public published-content reads            | Firestore client SDK + rules      |
| Server-rendered pages                     | Next.js Server Components         |
| Simple same-origin form mutation (future) | Server Action or route handler    |
| Health check (future)                     | `GET /api/health` route handler   |

Do not expose a public REST API unless a concrete client (Flutter, school integration) requires it.

## 3. Common request and response envelope

Callable request data:

```ts
type CallableRequest<T> = {
  idempotencyKey?: string;
  payload: T;
  client: {
    appVersion: string;
    locale: string;
    platform: "web" | "android" | "ios";
  };
};
```

Success:

```json
{
  "ok": true,
  "data": {},
  "requestId": "req_01J..."
}
```

Error:

```json
{
  "ok": false,
  "error": {
    "code": "PERMISSION_DENIED",
    "message": "You are not allowed to perform this action.",
    "details": null
  },
  "requestId": "req_01J..."
}
```

Suggested error codes: `INVALID_ARGUMENT`, `UNAUTHENTICATED`, `PERMISSION_DENIED`, `NOT_FOUND`,
`ALREADY_EXISTS`, `FAILED_PRECONDITION`, `RESOURCE_EXHAUSTED`, `ABORTED`, `INTERNAL`,
`UNAVAILABLE`. Do not leak stack traces or other users' data in `details`.

## 4. Authentication and authorization context

Every callable resolves:

1. Firebase Auth identity (`uid`).
2. Account status (`active` by default).
3. Role and admin scopes from server-owned data.
4. Relationship checks (parent link, teacher assignment, resource ownership).
5. App Check attestation (where configured).
6. Rate limit / quota.

A role claim is necessary but not sufficient for relationship-scoped resources.

## 5. Proposed callable functions

### 5.1 Identity and consent

| Function                 | Auth                 | Purpose                                            |
| ------------------------ | -------------------- | -------------------------------------------------- |
| `onboardStudent`         | Student              | Create/update learning profile after validation    |
| `createParentLinkInvite` | Parent               | Create a short-lived, rate-limited invite          |
| `acceptParentLinkInvite` | Parent/student       | Accept invite and create/activate link             |
| `revokeParentLink`       | Parent/student/admin | Revoke relationship with audit                     |
| `recordConsent`          | Guardian             | Store versioned consent evidence                   |
| `withdrawConsent`        | Guardian             | Withdraw consent and cascade required restrictions |
| `requestAccountDeletion` | Self/parent          | Start deletion workflow                            |
| `exportStudentData`      | Self/parent          | Create a private export package                    |

Example `onboardStudent` payload:

```json
{
  "payload": {
    "boardId": "cbse",
    "grade": 8,
    "interfaceLanguage": "en",
    "contentLanguage": "hi",
    "academicYear": "2026-2027",
    "ageBand": "13_17"
  }
}
```

Server validates the board is enabled, grade is 1–12, language is configured, and the age/consent
state permits the requested processing. It never accepts XP, coins, role or account status.

### 5.2 Content and administration

| Function                 | Auth                            | Purpose                                |
| ------------------------ | ------------------------------- | -------------------------------------- |
| `createContentDraft`     | Teacher/reviewer/admin          | Create draft with audit                |
| `updateContentDraft`     | Author/reviewer/admin           | Update draft fields                    |
| `submitContentForReview` | Author                          | Move draft to review                   |
| `reviewContent`          | Reviewer/admin                  | Approve/reject with reason and version |
| `publishContent`         | Admin                           | Publish approved content               |
| `archiveContent`         | Admin                           | Archive with replacement/notes         |
| `upsertQuestionKey`      | Reviewer/admin (server-only UI) | Update answer key, audited             |
| `setUserRole`            | Admin with role scope           | Change role/scopes with audit          |
| `suspendUser`            | Admin with moderation scope     | Suspend/reactivate account             |
| `getAuditLogs`           | Admin with audit scope          | Paginated, redacted audit access       |

Content functions must reject self-approval where required and must verify the content belongs to an
enabled curriculum.

### 5.3 Assessment

| Function           | Auth           | Purpose                                                    |
| ------------------ | -------------- | ---------------------------------------------------------- |
| `startAttempt`     | Student        | Validate eligibility and create an in-progress attempt     |
| `submitAttempt`    | Student        | Score answers, persist result, emit progress/reward events |
| `getAttemptReview` | Student/parent | Return score and allowed explanations                      |

`startAttempt` returns sanitized questions only. `submitAttempt` example:

```json
{
  "idempotencyKey": "attempt-demo-001",
  "payload": {
    "attemptId": "attempt_demo_001",
    "answers": [{ "questionId": "question_demo_001", "selectedOptionIds": ["c"] }],
    "clientDurationSeconds": 95
  }
}
```

The server ignores any client-provided score and recalculates from private keys. Replays return the
stored result. Attempt limits, quiz availability and entitlement checks are revalidated.

### 5.4 Rewards and entitlements

| Function             | Auth                      | Purpose                                        |
| -------------------- | ------------------------- | ---------------------------------------------- |
| `redeemReward`       | Student (guardian policy) | Atomic coin debit + redemption + entitlement   |
| `grantEntitlement`   | Admin/server              | Manual grant with reason and audit             |
| `revokeEntitlement`  | Admin/server              | Revoke with audit                              |
| `createSubscription` | Parent                    | Create provider subscription server-side       |
| `cancelSubscription` | Parent/admin              | Cancel at period end or immediately per policy |
| `razorpayWebhook`    | Provider (HTTPS)          | Verify signature and reconcile state           |

`redeemReward` requires a server-loaded reward, sufficient balance, eligibility and per-user limit.
It checks the idempotency key inside a transaction. Never trust a client-provided cost.

### 5.5 AI tutor

| Function     | Auth                     | Purpose                             |
| ------------ | ------------------------ | ----------------------------------- |
| `askAiTutor` | Student with entitlement | Moderated, curriculum-scoped answer |

Input includes topic/context IDs, not raw student identity. The function enforces age band, rate
limits, prompt safety, retrieval boundaries and response moderation. It never exposes provider keys
or allows the model to call privileged tools directly.

### 5.6 Scheduled and internal functions

| Function                   | Trigger          | Purpose                                    |
| -------------------------- | ---------------- | ------------------------------------------ |
| `expireEntitlements`       | Scheduled        | Mark expired access, reconcile state       |
| `computeLeaderboards`      | Scheduled        | Snapshot anonymous rankings                |
| `reconcileLedgers`         | Scheduled/manual | Detect balance/ledger drift                |
| `cleanupQuarantineUploads` | Scheduled        | Remove rejected/orphaned uploads           |
| `renewalReminders`         | Scheduled        | Notify parents before subscription renewal |

Internal award functions (`awardXp`, `awardCoins`, `awardBadge`) must not be publicly callable. They
are invoked by trusted server logic with idempotency keys.

## 6. Proposed route handlers

| Route                   | Method | Purpose                                   | Auth      |
| ----------------------- | ------ | ----------------------------------------- | --------- |
| `/api/health`           | GET    | Liveness/readiness metadata               | Public    |
| `/api/payments/webhook` | POST   | Provider webhook (if not using Functions) | Signature |

Do not add a route handler until it has a real caller and a test.

## 7. Authorization matrix

| Operation               | Student | Parent | Teacher  | Reviewer | Admin |
| ----------------------- | :-----: | :----: | :------: | :------: | :---: |
| Onboard own profile     |   Yes   |   No   |    No    |    No    |  No   |
| Link to student         | Accept  | Invite |    No    |    No    |  Yes  |
| Record consent          |   No    |  Yes   |    No    |    No    |  Yes  |
| Start/submit attempt    |   Yes   |   No   |    No    |    No    |  No   |
| Review attempt          |   Own   | Linked | Assigned |    No    |  Yes  |
| Create content draft    |   No    |   No   |   Yes    |   Yes    |  Yes  |
| Approve/publish content |   No    |   No   |    No    | Approve* |  Yes  |
| Redeem reward           |   Yes   |   No   |    No    |    No    |  No   |
| Purchase subscription   |   No    |  Yes   |    No    |    No    |  Yes  |
| Grant entitlement       |   No    |   No   |    No    |    No    |  Yes  |
| Change role             |   No    |   No   |    No    |    No    |  Yes  |
| Read audit logs         |   No    |   No   |    No    |    No    | Scope |

\* Approval rights depend on the reviewer role and must not allow self-approval of high-stakes
assessments.

## 8. Versioning and compatibility

- Additive fields are preferred; clients ignore unknown fields.
- A breaking change requires an API version or coordinated client release.
- Flutter clients will share the same callable contracts.
- Error codes are part of the contract; do not silently change their meaning.
- Deprecations are documented in [CHANGELOG.md](CHANGELOG.md) and [DECISIONS.md](DECISIONS.md).

## 9. Implemented foundation endpoints

These two callables exist in `functions/src/` and are exercised by the emulator tests. They are
foundation endpoints, not business features.

### `healthCheck`

- Authentication: not required.
- Input: none.
- Response: `status`, `service`, `version`, `environment`, `emulator`.
- Exposes no credentials, configuration values or internal infrastructure details.

### `getAuthenticatedContext`

- Authentication: required; unauthenticated calls return an HTTP 401-style
  `UNAUTHENTICATED` error.
- Input: none.
- Response: `uid`, validated `role` or `null`, `emailVerified`, `authTime`.
- Does not return email, phone, arbitrary custom claims or profile data.

## 10. Not implemented

Every other contract in this document is proposed. There are no business callables, route handlers,
webhooks, scheduled jobs or Firestore triggers. Phase 3 has not been started.
