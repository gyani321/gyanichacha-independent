# API Contracts

Phase 12 · See [mobile operations](MOBILE_API_CONTRACTS.md) for the Dart subset. No mobile-only authentication bypass or alternate database.

## Phase 11 · Production readiness

GET /api/ready returns configured (200) or unavailable (503) without secrets or a database call. POST /api/backend/accountPrivacy accepts data containing op export or status, or op request with confirm true and kind access, correction, withdrawal, deletion or grievance. Only verified active callers, own account only. Returns basic account fields, open kinds or open status respectively. No target UID. Backend JSON limit 1,000,000 bytes. Keep the X-Request-Id for support. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

The existing authenticated callable transport allowlists three operations. Request bodies use the existing data envelope. Do not include user IDs as proof of ownership.

- `studentInsights` accepts op view with locale and filter, preferences with optional save, generate with UUID requestId, locale, filter and weekly/monthly/custom kind, history with optional zero-based page (five per page), read/share/revoke/delete with report or redeem with report and token. Learner context is checked on the server. Period values are today, week, month, year, custom, weekly and monthly. Optional filters are from, to, subject, chapter and topic.
- `learningInbox` accepts action list, read, unread, all, dismiss or open. Individual actions require a currently authorized key. Page is zero-based. Optional category filters the five-row page. Only open returns a destination.
- `reportingAdmin` requires Super Admin. Summary takes filter with optional top-level board, grade, stream and status. Local-only settings requires save. Run and announce require explicit confirmation. Announcements require board, grade, English and Hindi text and requestId.

The study-session operation additionally accepts pulse with contentId, session UUID and sequence starting at zero. See [metric definitions](ANALYTICS_METRIC_DEFINITIONS.md).

## Phase 9.1 · Curriculum tutor

Authenticated allowlisted POST operations under /api/backend use the existing data envelope. `studentTutor` accepts op home (optional page 0–2 and source), read or delete (thread id), send (source, revision, optional existing id and turn with requestId UUID, question, mode and language). Home returns offline, paused or ready with choices and a history page. Read/send return ok with source, messages, context and allowance or a bounded provider error. Unauthorized requests fail closed. `tutorAdmin` accepts {} or {save} with the complete local policy. Results include local status, settings and daily totals only. [API source](../functions/src/modules/tutor/api.ts).

## Phase 8.3 · Direct publishing and moderation

Authenticated POST `/api/backend/{callable}` uses the existing bearer token, `{data}` request and `{result}` or safe error response. Use the [permission matrix](CMS_PERMISSION_MATRIX.md). None of these methods is public.

| Handler | Request and behavior |
| --- | --- |
| `getPublishingAccess`, `setPublishingAccess` | Empty input returns the caller's capabilities. Only Super Admin can set `{uid, enabled}` on an eligible editor or contributor. |
| `listContentRevisions`, `getContentRevision` | Use `workspace: true` to group by identity. Supports `type` or `types`, `status` including `changes` and `legacy`, academic, author, language and search filters. Pass back `nextCursor` until null. Open detail with `revisionId` for authorized fields, opaque version, history and permitted events or private key. |
| `createContentRevision`, `updateContentRevision` | Send the full form, `draftOnly: true` and a UUID `requestId` for creation. Update with `revisionId`, `expectedVersion` and a UUID `mutationId`. Retain the identity on retry. Use the returned draft ID and version for subsequent actions. |
| `publishRevision`, `unpublishContent` | Publish the exact validated revision with `expectedVersion`. A legacy approved revision remains compatible. Remove the live `revisionId` with a reason. A hold blocks republication. |
| `archiveContentRevision`, `manageContentDraft` | Archive a non-live version with a reason, or explicitly discard private changes with `discard` and a version. Draft operations include `restore`, `history`, `withdraw` and `revise`. |
| `manageAssessment` | Send `assessmentId`, `operation`, `expectedVersion` and applicable draft, UUID, revision number or reason. See [assessment API](ASSESSMENT_API.md). |
| `reportContent` | Send kind, content ID, revision ID, category, optional description, applicable learner and attempt IDs. Returns a receipt. See [student API](STUDENT_LEARNING_API.md). |
| `contentModeration` | Super Admin only. Use `list` with optional cursor, `decide` with report ID, expected version, reason and decision, or `release` with CMS revision ID and reason. Decisions are `investigating`, `dismissed`, `corrections` or `resolved`. |

A changed version is a failed precondition. Preserve the open form, fetch the current version and reconcile the changes. Never retry a stale edit with a fresh version automatically. Old queue endpoints remain available for optional review.

## Phase 8.2 · Local payment infrastructure

Two private handlers bring the Spark allowlist to 119 entries. Both accept a strict data object with an op discriminator and use the existing authenticated Next POST route. No provider webhook is allowlisted.

| Handler | Operation and input | Effect |
| --- | --- | --- |
| studentBilling | history | Own bounded payment records, eligibility, intervals and subscription summary. Requires verified adult learner. |
| studentBilling | quote with interval and optional coupon | Server-computed INR paise, discount and quote identifier. |
| studentBilling | checkout with the same selection, quote and requestId UUID | Idempotent local order. No success or amount field accepted. |
| studentBilling | status or cancelOrder with orderId | Verify ownership and reconcile or cancel an open checkout. |
| studentBilling | stopRenewal with subscriptionId and confirm true | Mark own subscription for period-end cancellation. |
| billingAdmin | overview | Verified Super Admin only. Current pricing, coupons, orders, subscriptions, refunds, inbox and audit. |
| billingAdmin | price with price object or coupon with coupon object | Optimistic versioned edits. See the [storage contract](PAYMENT_ARCHITECTURE.md). |
| billingAdmin | reconcile with orderId | Verify provider snapshot and retry outstanding notifications. |
| billingAdmin | refund with orderId, positive integer amount, requestId UUID and confirm true | Audited, idempotent simulated refund. |
| billingAdmin | revoke with subscriptionId and confirm true | Immediate audited entitlement revocation. |

Only history and overview are available outside the explicit local harness. All payment mutations are simulated. No UI or API issues tax invoices.

## Phase 8.1 · Membership and entitlements

All calls require authenticated trusted transport. The Spark allowlist now has 117 entries. The Next endpoint is POST /api/backend/{callable} with a data envelope.

| Operation | Input | Result and authority |
| --- | --- | --- |
| getMembership | Optional learnerId | Resolved learner only. Effective status, expiry, active plan descriptions without prices, coin balance, grants and resource rows with lock, policy, rewardId and version. |
| membershipAdmin | Optional stable content or assessment id | Super Admin only. Plans, badge catalogue, policy targets, membership status, grants and changes. |
| configureMembership | kind plan with a full plan including version, or kind resource/assessment with id, version and policy | Super Admin only. For a resource use a revision ID returned by membershipAdmin. For an assessment use its assessment ID. Returns the new version. Stale edits fail with failed-precondition. |
| redeemReward | rewardId, optional learnerId, version required for an educational offer | Existing catalogue redemption preserved. Use the exact rewardId and offer version from getMembership. Cost, balance and authorization come from the server. |

A policy has premium (boolean), coins (positive integer or null) and badgeId (catalogue ID or null). Resource and assessment lists include locked. Protected reads reject missing rights with permission-denied. No activation, charge or subscription mutation is exposed.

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
