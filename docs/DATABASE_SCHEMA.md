# Firestore Database Schema

## Phase 11 · Production readiness

privacyRequests/{uid}_{kind} is a server-only slot with authenticated uid, validated kind, status open and requestedAt server timestamp. Idempotent concurrent open and audit in one transaction. Restricted manual closure after verification. Reopening replaces the slot. Keep the separate restricted case record and audit. No direct client rules, hard deletion or migration. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

Server-only records extend existing learner data. Review the checked-in indexes before any approved rollout.

| Path | Contents |
| --- | --- |
| learningPreferences/{profile} | Optional goals, zone, quiet window, categories, locale, email and report opt-ins |
| studyIntervals/{profile_session} | Latest sequence and server stamp, revision, academic dimensions and day seconds. learnerState.lastPulseMs limits concurrent credit |
| assessmentAttempts | Additional academicScope and reportingOutcomes projection. Private grading remains separate from analytics |
| progressReports/{digest} | Owner, kind, locale, template, created and expiry milliseconds, frozen summary and reference evidence, optional single share digest and recipient |
| notifications/{digest} | Learning flag, owner, category, type, read and dismissal flags and Firestore creation timestamp |
| reportingSettings/global and jobCursor | Policy and bounded rotation position |
| reportAnnouncements/{digest} | Synthetic bilingual audience, creation and expiry |
| reportJobs/{digest} and reportMail/{digest} | Lease, attempt, due time and state or simulated mail status. No message body |

See [security and retention](REPORT_SECURITY_AND_PRIVACY.md).

## Phase 9.1 · Curriculum tutor

Trusted server collections only. `tutorSettings/global` stores enabled, modes, free, premium, days, length and updater metadata. `tutorHistory/{uid}` contains a bounded threads array with UUID, source ID, revision ID, started epoch milliseconds and turns (request UUID, question, mode and language). `tutorUsage/{uid}` stores UTC date and accepted UUIDs. `tutorDaily/{YYYY-MM-DD}` aggregates requests, provider errors, inputTokens and outputTokens. See [retention and limits](AI_USAGE_AND_COST_CONTROLS.md). No client grants or migrations.

## Phase 8.3 · Educational revisions and moderation

The [lifecycle](CMS_CONTENT_LIFECYCLE.md) supersedes earlier publication state diagrams. All new records use server-authorized access. Missing optional grants are false. Existing live data requires no bulk backfill.

| Path | Purpose |
| --- | --- |
| `contributorProfiles/{uid}`, `users/{uid}` | `directPublishing` is an individual contributor or editor grant, respectively. Existing approval, ownership, subject and curriculum checks remain. |
| `contentRevisions/{revisionId}`, `questionKeys/{revisionId}` | Stable content ID, revision number, creator, editing actor, change summary, creation and publication times, publication method and version information. Published material is immutable. Private keys remain separate. Superseded and discarded records remain historical. |
| `publishedContent/{contentId}` | Single active delivery projection. Atomic replacement preserves membership classification. Unpublishing removes this derived record only. |
| `contentControls/{contentId}` | Removal and archive references, hold, policy requirement, actor and timestamp. Compute effective status using these and the live pointer. Raw published status alone never authorizes delivery. |
| `assessments/{id}`, `assessmentRevisions/{id}-rN` | Active definition, optional private `working` copy and hold, immutable publication snapshots, initial grading rules for legacy attempts. New attempts pin the assessment revision, question revisions, marks and grading rules. |
| `contentReports/{id}`, `reportLimits/{uid}` | Deterministic per-reporter, kind, content and revision ID. Stores private reporter reference, bounded category and text, status, timestamps and any recorded decision. A transaction maintains recent accepted report times. |
| `auditLogs/{id}` | Actor, subject, action, content and revision IDs where applicable, server timestamps, reason, publication method or report reference. |

Stable access policies remain keyed to the resource or assessment. Table rows are encoded as Firestore-safe records and decoded for readers. The read paths use existing records and single-field lookups. Live indexes and quotas require owner verification.

## Phase 8.2 · Local payment infrastructure

[Billing inventory](PAYMENT_ARCHITECTURE.md) defines billingPrices, billingCoupons, billingUsage, billingAccounts, checkoutSessions, billingSessions, paymentOrders, billingSubscriptions, billingReceipts, billingEvents, billingAudit, refundRequests, billingRefunds and the isolated mockPayments ledger. Existing memberships receive verified local projections. No migration, payment credentials or GyaniCoin schema changes.

## Phase 8.1 · Membership and entitlements

See the [membership record inventory](MEMBERSHIP_ARCHITECTURE.md). membershipPlans, membershipHistory, memberships and accessPolicies are server-only. Optional accessPolicy, restricted and offerVersion fields on publishedContent and assessments allow legacy records to remain free. The bonusOnly requirement is retained. Educational grants extend entitlements and coinTransactions without backfilling old records.

**Status:** Proposed production design. Phase 2 added emulator-only security rules, synthetic seed
documents and index proposals in `firestore.indexes.json`, but no Firestore production database,
collection or index has been created or deployed. Field names and structures may still change after
owner review.

## 1. Design conventions

- Collections and fields use `camelCase` to match the product vocabulary.
- Timestamps are Firestore `Timestamp` values written by the server unless explicitly noted.
- Every mutable document has `createdAt` and `updatedAt`; append-only records may only have
  `createdAt`.
- IDs:
  - Curriculum/content slugs use deterministic document IDs (for example `cbse`, `mathematics`,
    `cbse_2026-2027_g6_math`).
  - Ledger records use a deterministic ID derived from the idempotency key, or an auto ID plus a
    uniquely enforced key field through a transaction/claim document.
  - Relationship records use deterministic composite IDs such as `${parentUid}_${studentUid}`.
- Store IDs rather than deep object graphs. Denormalize only display fields needed for a query.
- Avoid unbounded arrays. Arrays are capped (roughly 100–200 entries); history moves to a
  subcollection or ledger.
- Sensitive data is isolated by collection and field; Firestore rules cannot hide fields inside a
  readable document, so private fields must not live in public documents.
- Public curriculum reads require `status == "published"` and an enabled board/grade.
- `schemaVersion` is incremented when a document's shape changes in a non-additive way.
- Firestore has no server-enforced unique indexes. Use deterministic IDs or a transaction with a
  uniqueness-claim document.
- Composite indexes listed below are proposals. Phase 2 records them in
  `firestore.indexes.json`; they are not deployed or validated against live query plans.

## 2. Relationship overview

```text
users 1──1 studentProfiles
users 1──* parentLinks *──1 users (guardian)
users 1──* consents (subject/guardian)
boards 1──* curricula 1──* chapters 1──* topics 1──* contentAssets
subjects 1──* chapters/topics
concepts *──* topics (embedded references, capped)
topics 1──* questions 1──1 questionKeys
quizzes *──* questions (embedded question references)
users 1──* attempts *──1 quizzes
users 1──* progress *──1 topics
users 1──* xpEvents / coinTransactions (append-only ledgers)
badges *──* users through userBadges
leaderboards 1──* leaderboard entries (public) + private identity mapping
rewardCatalog 1──* rewardRedemptions *──1 users
users 1──* subscriptions 1──* entitlements
users 1──* notifications
users(actor) 1──* auditLogs
platformSettings (global configuration documents)
```

## 3. Permission notation

| Notation        | Meaning                                                           |
| --------------- | ----------------------------------------------------------------- |
| `public`        | Readable without authentication, only when published/enabled      |
| `self`          | The authenticated owner                                           |
| `linked parent` | An active, verified parent link                                   |
| `assigned`      | A teacher explicitly assigned to the student/class                |
| `content role`  | Teacher (draft), reviewer, or admin, with backend checks          |
| `admin`         | Administrator with the required permission scope                  |
| `server only`   | Cloud Functions / trusted backend; no client read or write        |
| `server write`  | Client may read according to scope, but only the server may write |

## 4. Collections

---

### 4.1 `users`

**Purpose:** Authentication-linked account record, role, status and global preferences. This is the
private account document, not the student's learning profile.

**Document ID:** Firebase Auth `uid`.

**Fields:**

| Field                        | Type           | Required | Notes                                                                                                                                                       |
| ---------------------------- | -------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uid`                        | string         | yes      | Matches document ID                                                                                                                                         |
| `email`                      | string \| null | no       | Private; required for email auth                                                                                                                            |
| `emailVerified`              | boolean        | yes      | Mirrors auth state; server-updated                                                                                                                          |
| `phoneNumber`                | string \| null | no       | Private                                                                                                                                                     |
| `displayName`                | string         | no       | Account-level name                                                                                                                                          |
| `photoURL`                   | string \| null | no       | Account avatar, not necessarily a child photo                                                                                                               |
| `role`                       | string         | yes      | `student`, `parent`, `teacher`, `reviewer`, `admin`, `super-admin`, `editor` (Phase 5A admin roles; server-granted only — see `docs/ADMIN_ARCHITECTURE.md`) |
| `accountKind`                | string         | yes      | Phase 4B.3: `adult-learner` (role student) or `parent`; server-set at provisioning, never client-assigned                                                   |
| `adminScopes`                | array<string>  | no       | Fine-grained admin permissions                                                                                                                              |
| `accountStatus`              | string         | yes      | `active`, `suspended`, `deletion_pending`, `deleted`                                                                                                        |
| `authProviders`              | array<string>  | yes      | Provider IDs                                                                                                                                                |
| `preferredInterfaceLanguage` | string         | yes      | `en`, `hi`, ...                                                                                                                                             |
| `preferredContentLanguage`   | string         | yes      | Independent from interface language                                                                                                                         |
| `mfaEnabled`                 | boolean        | yes      | Required for staff before launch                                                                                                                            |
| `adultConfirmed`             | boolean        | no       | Phase 5J.5: server-recorded signup adult self-declaration (new creations only; declared at provisioning, not proof of age)                                  |
| `eligibility`                | map            | no       | Phase 5J.5: `{ kind: "adult-self-declaration", accountPurpose, confirmedAt }`, server-written at provisioning                                                  |
| `lastLoginAt`                | timestamp      | no       | Server-written                                                                                                                                              |
| `deletionRequestedAt`        | timestamp      | no       | Account deletion workflow                                                                                                                                   |
| `createdAt`                  | timestamp      | yes      | Server timestamp                                                                                                                                            |
| `updatedAt`                  | timestamp      | yes      | Server timestamp                                                                                                                                            |
| `schemaVersion`              | number         | yes      | Starting at 1                                                                                                                                               |

**Relationships:** `studentProfiles` shares the same ID for students. `parentLinks`, `consents`,
`attempts`, ledgers, notifications and audit logs reference `uid`.

**Phase 6 learning collections (callable-only; clients denied by rules):**
`learningProgress/{profileId}_{contentId}` (state, published/completed revision
ids, timestamps, video position, academic scope snapshot),
`learningBookmarks/{profileId}_{contentId}` (title snapshot + academic ids),
`learnerState/{profileId}` (last location + measured `totalActiveSeconds`).
Deterministic ids make writes idempotent/transactional. Student reads serve
bodies only from the `publishedContent` projection joined to its still-
`published` `contentRevisions` document. See `docs/LEARNING_PROGRESS_MODEL.md`.

**Example:**

```json
{
  "uid": "demo_user_001",
  "email": "demo.student@example.test",
  "emailVerified": true,
  "phoneNumber": null,
  "displayName": "Demo Student",
  "photoURL": null,
  "role": "student",
  "adminScopes": [],
  "accountStatus": "active",
  "authProviders": ["password"],
  "preferredInterfaceLanguage": "en",
  "preferredContentLanguage": "hi",
  "mfaEnabled": false,
  "lastLoginAt": "<Timestamp>",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>",
  "schemaVersion": 1
}
```

**Access:** Read: self, admin. Write: self may update only display name, photo URL and language
preferences via a validated path; role, status, claims, email/phone verification and admin scopes are
server-only. Admin role changes are audited.

**Queries/indexes:** Admin list by role and status ordered by `createdAt`; exact email lookup is an
admin-only backend query. Proposed index: `role ASC, accountStatus ASC, createdAt DESC`.

---

### 4.2 `studentProfiles`

**Purpose:** Learning-specific profile used for personalization, theming and progress.

**Document ID:** Student `uid`. **Guardian-managed variant (Phase 4B.3):** the document ID is a
server-generated learner profile ID (`learner_<hash>`) independent of any Auth UID, with
`accountKind: guardian-managed-learner`, `guardianUid`, `status`
(`pending_consent`/`active`/`suspended`), `consentId`, null board/grade/academicYear and
`ageBand: guardian_managed` (dev marker — no age inferred). Such profiles are created only by
the provisioning callable; clients cannot create them or set relationship fields.

**Fields:**

| Field                  | Type           | Required | Notes                                           |
| ---------------------- | -------------- | -------- | ----------------------------------------------- |
| `uid`                  | string         | yes      | Matches document ID                             |
| `displayName`          | string         | yes      | Student-visible name                            |
| `anonymousName`        | string         | yes      | Generated, non-identifying leaderboard name     |
| `avatarKey`            | string         | no       | Predefined avatar, not an uploaded photo        |
| `boardId`              | string         | yes      | References `boards`                             |
| `grade`                | number         | yes      | 1–12                                            |
| `streamId`             | string \| null | no       | Senior-secondary stream                         |
| `academicYear`         | string         | yes      | e.g. `2026-2027`                                |
| `interfaceLanguage`    | string         | yes      | UI language                                     |
| `contentLanguage`      | string         | yes      | Learning content language                       |
| `ageBand`              | string         | yes      | `under_13`, `13_17`, `18_plus`; avoid exact DOB |
| `schoolId`             | string \| null | no       | Future institutional linking                    |
| `learningGoals`        | array<string>  | no       | Capped list                                     |
| `themeOverride`        | string \| null | no       | Future class-level override                     |
| `leaderboardOptIn`     | boolean        | yes      | Default false for younger classes               |
| `publicProfileEnabled` | boolean        | yes      | Default false                                   |
| `xpTotal`              | number         | yes      | Denormalized balance, ledger-authoritative      |
| `level`                | number         | yes      | Derived from XP                                 |
| `coinBalance`          | number         | yes      | Denormalized balance, ledger-authoritative      |
| `streak`               | map            | no       | Current/longest streak metadata                 |
| `stats`                | map            | no       | Derived display counters                        |
| `createdAt`            | timestamp      | yes      | Server timestamp                                |
| `updatedAt`            | timestamp      | yes      | Server timestamp                                |
| `lastActiveAt`         | timestamp      | no       | Server-written                                  |
| `schemaVersion`        | number         | yes      |                                                 |

**Relationships:** One-to-one with a student `users` document. Referenced by progress, attempts,
ledgers, redemptions, entitlements and leaderboard private mappings.

**Example:**

```json
{
  "uid": "demo_user_001",
  "displayName": "Demo Student",
  "anonymousName": "Bright Falcon 42",
  "avatarKey": "avatar_03",
  "boardId": "cbse",
  "grade": 8,
  "streamId": null,
  "academicYear": "2026-2027",
  "interfaceLanguage": "en",
  "contentLanguage": "hi",
  "ageBand": "13_17",
  "schoolId": null,
  "learningGoals": ["improve_algebra"],
  "themeOverride": null,
  "leaderboardOptIn": false,
  "publicProfileEnabled": false,
  "xpTotal": 0,
  "level": 1,
  "coinBalance": 0,
  "streak": { "current": 0, "longest": 0 },
  "stats": {},
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>",
  "schemaVersion": 1
}
```

**Phase 4B.5 dashboard read:** `getPersonalizedDashboard` (Admin SDK callable) is the only
dashboard data path — it returns profile/academic fields, curriculum availability, theme ID
and stored economy counters after server-side authorization (see
`docs/DASHBOARD_ARCHITECTURE.md`). No new collections; no client reads of learner documents
for dashboards.

**Access:** Read: self, linked parent (limited fields), assigned teacher (limited fields), admin.
Write: self may update display name, avatar key and language preferences; grade/board/age band,
balances, opt-ins and status are server-managed. Parent/teacher reads use a summary view or backend
projection; do not expose private account fields.

**Queries/indexes:** Board/grade cohort counts; admin dashboards. Proposed indexes:
`boardId ASC, grade ASC, updatedAt DESC`; `schoolId ASC, grade ASC, updatedAt DESC`.

---

### 4.3 `parentLinks`

**Purpose:** Verified relationship between a guardian account and a student account.

**Document ID:** `${parentUid}_${studentUid}`.

**Fields:** `parentUid` string (required), `studentUid` string (required), `status` string
(`pending`, `active`, `revoked`, `expired`), `relationship` string (`mother`, `father`, `guardian`,
`other`), `invitationId` string, `invitedBy` string, `invitedAt` timestamp, `acceptedAt` timestamp,
`revokedAt` timestamp, `permissions` map (`viewProgress`, `manageSubscription`, `manageConsent`,
`managePrivacy` booleans), `consentId` string optional, `createdAt`, `updatedAt`.

**Relationships:** References two `users` documents and a `consents` record. Multiple guardians may
link to one student; each link is independently revocable.

**Example:**

```json
{
  "parentUid": "demo_parent_001",
  "studentUid": "demo_user_001",
  "status": "active",
  "relationship": "guardian",
  "invitationId": "inv_demo_001",
  "invitedBy": "demo_parent_001",
  "invitedAt": "<Timestamp>",
  "acceptedAt": "<Timestamp>",
  "permissions": {
    "viewProgress": true,
    "manageSubscription": true,
    "manageConsent": true,
    "managePrivacy": true
  },
  "consentId": "consent_demo_001",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: involved parent, student (limited), admin. Write: server only; invitations and
acceptance are validated functions with rate limits. Never allow one guardian to enumerate another
family's links.

**Queries/indexes:** `studentUid ASC, status ASC`; `parentUid ASC, status ASC`;
`invitationId ASC` for pending-invite resolution.

---

### 4.4 `consents`

**Purpose:** Versioned, auditable record of parental/guardian consent and withdrawal.

**Document ID:** Auto ID, or `consent_<uuid>`.

**Fields:** `subjectUid` string (required), `guardianUid` string (required unless self-consent),
`consentType` string (`account_creation`, `data_processing`, `ai_tutoring`, `leaderboard`,
`notifications`, `payment`), `policyVersion` string, `status` string (`pending`, `granted`,
`withdrawn`, `expired`), `verificationMethod` string (`otp`, `email_link`, `offline`, `in_person`),
`verificationReference` string (reference only, never raw identity documents), `evidenceAssetPath`
string optional, `grantedAt` timestamp, `withdrawnAt` timestamp, `expiresAt` timestamp,
`supersedesId` string optional, `createdAt`, `updatedAt`, `schemaVersion`.

**Phase 4B.3 state machine (implemented, emulator-only):** guardian-managed consent records use
document ID `consent_{learnerId}` and statuses `pending_verification → pending_consent → granted`,
with `declined` from either pending state and `withdrawn`/`expired` terminal from `granted`.
Records carry `consentType: platform_use`, `policyVersion: dev-2026-12-11`, an append-only
`history[]` (`{status, at, actorUid, method}`), and `expiresAt` (set on grant). Effective access
requires active link + granted + unexpired consent + active profile — enforced in callables and
in `hasActiveParentLink` rules. Synthetic verification
(`verificationMethod: synthetic_emulator_fixture`) is a test fixture only, never legal consent;
see `docs/PARENTAL_CONSENT.md`.

**Relationships:** Referenced by parent links and onboarding state. Withdrawal creates a new consent
record that supersedes the previous one; do not erase history.

**Example:**

```json
{
  "subjectUid": "demo_user_001",
  "guardianUid": "demo_parent_001",
  "consentType": "data_processing",
  "policyVersion": "2026-12-01",
  "status": "granted",
  "verificationMethod": "otp",
  "verificationReference": "verification_demo_001",
  "grantedAt": "<Timestamp>",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>",
  "schemaVersion": 1
}
```

**Access:** Read: guardian, subject (limited current status), admin. Write: server only. Consent
evidence may live in private Cloud Storage, not in the consent document. Retention follows legal
review.

**Queries/indexes:** `subjectUid ASC, consentType ASC, createdAt DESC`;
`guardianUid ASC, createdAt DESC`; `status ASC, expiresAt ASC` for expiry jobs.

---

### 4.5 `boards`

**Purpose:** Education board registry and availability.

**Document ID:** Board slug (`cbse`, `icse`, `maharashtra-state-board`, `mp-state-board`).

**Fields:** `id` string, `name` string, `shortName` string, `country` string (`IN`), `isActive`
boolean, `supportedGrades` array<number>, `description` string, `metadata` map (optional display
config), `createdAt`, `updatedAt`.

**Relationships:** Parent of `curricula`; referenced by `studentProfiles.boardId`.

**Example:**

```json
{
  "id": "cbse",
  "name": "Central Board of Secondary Education",
  "shortName": "CBSE",
  "country": "IN",
  "isActive": true,
  "supportedGrades": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  "description": "Initial MVP board.",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when `isActive`; admin sees inactive. Write: admin only.

**Queries/indexes:** `isActive ASC, shortName ASC`.

---

### 4.6 `curricula`

**Purpose:** A versioned curriculum offering for one board, academic year, class and stream.

**Document ID:** Deterministic slug, e.g. `cbse_2026-2027_g8`.

**Fields:** `id` string, `boardId` string, `academicYear` string, `grade` number, `streamId`
string \| null, `version` string, `status` string (`draft`, `under_review`, `approved`, `published`,
`archived`), `subjectIds` array<string>, `effectiveFrom` timestamp, `effectiveTo` timestamp \| null,
`publishedAt` timestamp, `source` map, `license` map, `createdBy` string, `reviewedBy` string,
`createdAt`, `updatedAt`.

**Relationships:** References `boards` and `subjects`; parent of `chapters`, `topics`, `quizzes` and
`questions`.

**Example:**

```json
{
  "id": "cbse_2026-2027_g8",
  "boardId": "cbse",
  "academicYear": "2026-2027",
  "grade": 8,
  "streamId": null,
  "version": "1.0.0",
  "status": "published",
  "subjectIds": ["mathematics", "science"],
  "effectiveFrom": "<Timestamp>",
  "effectiveTo": null,
  "publishedAt": "<Timestamp>",
  "createdBy": "demo_reviewer_001",
  "reviewedBy": "demo_reviewer_002",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public only when `published` and the board is active; content roles see drafts.
Write: reviewer/admin through the CMS; publication is audited.

**Queries/indexes:** `boardId ASC, academicYear ASC, grade ASC, status ASC`; `status ASC,
updatedAt DESC` for review queues.

---

### 4.7 `subjects`

**Purpose:** Reusable subject registry independent of board/year.

**Document ID:** Subject slug (`mathematics`, `science`).

**Fields:** `id` string, `slug` string, `name` map<locale, string>, `description` map<locale, string>,
`iconKey` string, `colorToken` string, `order` number, `isActive` boolean, `createdAt`, `updatedAt`.

**Relationships:** Referenced by curricula, chapters, topics, questions and concepts.

**Example:**

```json
{
  "id": "mathematics",
  "slug": "mathematics",
  "name": { "en": "Mathematics", "hi": "गणित" },
  "description": { "en": "Numbers, algebra, geometry and data." },
  "iconKey": "calculator",
  "colorToken": "subject-math",
  "order": 10,
  "isActive": true,
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when active; content roles see inactive. Write: admin only.

**Queries/indexes:** `isActive ASC, order ASC`.

---

### 4.8 `chapters`

**Purpose:** Chapter within a specific curriculum and subject.

**Document ID:** Deterministic slug, e.g. `cbse_2026-2027_g8_math_ch03`.

**Fields:** `id` string, `curriculumId` string, `boardId` string, `academicYear` string, `grade`
number, `subjectId` string, `streamId` string \| null, `title` map<locale, string>, `description`
map<locale, string>, `order` number, `estimatedMinutes` number, `prerequisiteChapterIds`
array<string>, `conceptIds` array<string>, `status` string, `version` string, `publishedAt`
timestamp, `reviewedBy` string, `source` map, `license` map, `createdAt`, `updatedAt`.

**Relationships:** Belongs to `curricula` and `subjects`; parent of `topics`, `contentAssets`,
`questions` and `quizzes` where applicable.

**Example:**

```json
{
  "id": "cbse_2026-2027_g8_math_ch03",
  "curriculumId": "cbse_2026-2027_g8",
  "boardId": "cbse",
  "academicYear": "2026-2027",
  "grade": 8,
  "subjectId": "mathematics",
  "streamId": null,
  "title": { "en": "Understanding Quadrilaterals", "hi": "चतुर्भुजों को समझना" },
  "description": { "en": "Properties and classification of quadrilaterals." },
  "order": 3,
  "estimatedMinutes": 240,
  "prerequisiteChapterIds": [],
  "conceptIds": ["quadrilaterals", "polygons"],
  "status": "published",
  "version": "1.0.0",
  "publishedAt": "<Timestamp>",
  "reviewedBy": "demo_reviewer_002",
  "source": { "type": "original" },
  "license": { "type": "platform_owned" },
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when published and curriculum published. Write: content roles through CMS.

**Queries/indexes:** `curriculumId ASC, subjectId ASC, status ASC, order ASC`;
`boardId ASC, grade ASC, subjectId ASC, status ASC`.

---

### 4.9 `topics`

**Purpose:** Teachable unit within a chapter, linking concepts, resources, practice and assessments.

**Document ID:** Deterministic slug or auto ID.

**Fields:** `id` string, `chapterId` string, `curriculumId` string, `boardId` string, `grade` number,
`subjectId` string, `title` map<locale, string>, `description` map<locale, string>, `objectives`
map<locale, array<string>>, `difficulty` string (`beginner`, `intermediate`, `advanced`),
`estimatedMinutes` number, `prerequisiteConceptIds` array<string>, `conceptIds` array<string>,
`resourceCount` number, `questionCount` number, `quizIds` array<string>, `order` number, `status`
string, `version` string, `publishedAt` timestamp, `reviewedBy` string, `source` map, `license` map,
`createdAt`, `updatedAt`.

**Relationships:** Belongs to a chapter; referenced by content assets, questions, progress and
quizzes; maps to reusable concepts.

**Example:**

```json
{
  "id": "cbse_2026-2027_g8_math_ch03_t02",
  "chapterId": "cbse_2026-2027_g8_math_ch03",
  "curriculumId": "cbse_2026-2027_g8",
  "boardId": "cbse",
  "grade": 8,
  "subjectId": "mathematics",
  "title": { "en": "Angle Sum Property", "hi": "कोण योग गुण" },
  "description": { "en": "Derive and apply the angle sum property." },
  "objectives": { "en": ["Explain the property", "Solve numerical problems"] },
  "difficulty": "intermediate",
  "estimatedMinutes": 35,
  "prerequisiteConceptIds": ["angles"],
  "conceptIds": ["quadrilaterals", "angle_sum"],
  "resourceCount": 2,
  "questionCount": 8,
  "quizIds": ["quiz_demo_001"],
  "order": 2,
  "status": "published",
  "version": "1.0.0",
  "publishedAt": "<Timestamp>",
  "reviewedBy": "demo_reviewer_002",
  "source": { "type": "original" },
  "license": { "type": "platform_owned" },
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when published. Write: content roles. Counts are server-maintained; do not
trust client increments.

**Queries/indexes:** `chapterId ASC, status ASC, order ASC`; `curriculumId ASC, subjectId ASC,
status ASC, order ASC`; `grade ASC, subjectId ASC, difficulty ASC, status ASC` for recommendations.

---

### 4.10 `concepts`

**Purpose:** Reusable educational concept library that can appear in multiple curricula, classes and
difficulty levels.

**Document ID:** Concept slug (`fractions`, `angle_sum`).

**Fields:** `id` string, `slug` string, `title` map<locale, string>, `description` map<locale,
string>, `subjectId` string, `difficulty` string, `prerequisiteConceptIds` array<string>,
`topicRefs` array<`{ curriculumId, topicId, grade }`> (capped), `standardsRefs` array<string>,
`isActive` boolean, `createdAt`, `updatedAt`.

**Relationships:** Many-to-many with topics through embedded references. Long-term, if references
exceed the array cap, move them to `concepts/{conceptId}/topicRefs`.

**Example:**

```json
{
  "id": "fractions",
  "slug": "fractions",
  "title": { "en": "Fractions", "hi": "भिन्न" },
  "description": { "en": "Representing and operating on parts of a whole." },
  "subjectId": "mathematics",
  "difficulty": "intermediate",
  "prerequisiteConceptIds": ["division"],
  "topicRefs": [{ "curriculumId": "cbse_2026-2027_g6", "topicId": "topic_demo_001", "grade": 6 }],
  "standardsRefs": [],
  "isActive": true,
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when active (approved concept metadata). Write: reviewer/admin.

**Queries/indexes:** `subjectId ASC, isActive ASC, slug ASC`; array-contains queries on
`prerequisiteConceptIds` are limited and should be used sparingly.

---

### 4.11 `contentAssets`

**Purpose:** Video, note, illustration, transcript or downloadable resource attached to a topic.

**Document ID:** Auto ID.

**Fields:** `id` string, `topicId` string, `chapterId` string, `curriculumId` string, `type` string
(`video`, `note`, `illustration`, `transcript`, `download`), `title` map<locale, string>,
`description` map<locale, string>, `language` string, `storagePath` string \| null, `externalProvider`
string \| null (`youtube`), `externalId` string \| null, `embedUrl` string \| null, `thumbnailUrl`
string \| null, `durationSeconds` number \| null, `creator` string, `attribution` string,
`license` map, `sourceUrl` string, `accessibility` map (`captions`, `transcriptAssetId`, `altText`),
`order` number, `status` string, `version` string, `reviewedBy` string, `publishedAt` timestamp,
`createdAt`, `updatedAt`.

**Relationships:** Belongs to a topic/chapter/curriculum. Storage paths point to Cloud Storage;
external IDs point to authorized embeds.

**Example:**

```json
{
  "id": "asset_demo_001",
  "topicId": "cbse_2026-2027_g8_math_ch03_t02",
  "chapterId": "cbse_2026-2027_g8_math_ch03",
  "curriculumId": "cbse_2026-2027_g8",
  "type": "video",
  "title": { "en": "Angle Sum Property — Introduction" },
  "language": "en",
  "storagePath": null,
  "externalProvider": "youtube",
  "externalId": "VIDEO_ID_PLACEHOLDER",
  "embedUrl": "https://www.youtube.com/embed/VIDEO_ID_PLACEHOLDER",
  "thumbnailUrl": null,
  "durationSeconds": 420,
  "creator": "Demo Creator",
  "attribution": "Embedded with permission. Demo metadata only.",
  "license": { "type": "embed_permission", "reference": "demo" },
  "sourceUrl": "https://www.youtube.com/watch?v=VIDEO_ID_PLACEHOLDER",
  "accessibility": { "captions": true, "transcriptAssetId": "asset_demo_002" },
  "order": 1,
  "status": "published",
  "version": "1.0.0",
  "reviewedBy": "demo_reviewer_002",
  "publishedAt": "<Timestamp>",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when published and parent topic published. Write: content roles. Never store
downloaded copyrighted media.

**Queries/indexes:** `topicId ASC, status ASC, order ASC`; `curriculumId ASC, type ASC, status ASC`;
`language ASC, status ASC`.

---

### 4.12 `questions`

**Purpose:** Question content without any answer key.

**Document ID:** Auto ID.

**Fields:** `id` string, `topicId` string, `chapterId` string \| null, `curriculumId` string,
`subjectId` string, `grade` number, `conceptIds` array<string>, `type` string (`single_choice`,
`multiple_choice`, `numeric`, `short_answer`, `true_false`), `difficulty` string, `stem`
map<locale, string>, `options` array<`{ id, text: map, mediaAssetId? }`> (choice types), `media`
map optional, `explanationAvailable` boolean, `status` string, `version` string, `source` map,
`license` map, `authoredBy` string, `reviewedBy` string, `createdAt`, `updatedAt`.

**Relationships:** One-to-one with `questionKeys`; referenced by `quizzes` and `attempts`.

**Example:**

```json
{
  "id": "question_demo_001",
  "topicId": "cbse_2026-2027_g8_math_ch03_t02",
  "chapterId": "cbse_2026-2027_g8_math_ch03",
  "curriculumId": "cbse_2026-2027_g8",
  "subjectId": "mathematics",
  "grade": 8,
  "conceptIds": ["quadrilaterals", "angle_sum"],
  "type": "single_choice",
  "difficulty": "intermediate",
  "stem": { "en": "What is the sum of interior angles of a quadrilateral?" },
  "options": [
    { "id": "a", "text": { "en": "180°" } },
    { "id": "b", "text": { "en": "270°" } },
    { "id": "c", "text": { "en": "360°" } },
    { "id": "d", "text": { "en": "540°" } }
  ],
  "explanationAvailable": true,
  "status": "published",
  "version": "1.0.0",
  "authoredBy": "demo_reviewer_001",
  "reviewedBy": "demo_reviewer_002",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Do not expose the full question bank publicly. Questions are delivered by a server
function scoped to an active quiz/attempt, or read by content roles. Write: content roles. Answer
keys are never in this document.

**Queries/indexes:** `topicId ASC, status ASC, difficulty ASC`; `curriculumId ASC, grade ASC,
subjectId ASC, status ASC`; `conceptIds array-contains, status ASC` (use deliberately).

---

### 4.13 `questionKeys`

**Purpose:** Private answer keys, rubrics and explanations.

**Document ID:** Same as `questionId` (one-to-one).

**Fields:** `questionId` string, `correctOptionIds` array<string> (choice), `numericAnswer` number
\| null, `tolerance` number \| null, `rubric` map (short answer), `explanation` map<locale, string>,
`solutionSteps` map<locale, array<string>>, `answerVersion` string, `reviewedBy` string,
`reviewedAt` timestamp, `updatedAt`, `schemaVersion`.

**Relationships:** Exactly one per question. Never embedded in public question documents.

**Example:**

```json
{
  "questionId": "question_demo_001",
  "correctOptionIds": ["c"],
  "numericAnswer": null,
  "tolerance": null,
  "rubric": {},
  "explanation": { "en": "A quadrilateral can be split into two triangles, so 2 × 180° = 360°." },
  "solutionSteps": { "en": ["Draw a diagonal.", "Sum two triangle angle sums."] },
  "answerVersion": "1.0.0",
  "reviewedBy": "demo_reviewer_002",
  "reviewedAt": "<Timestamp>",
  "updatedAt": "<Timestamp>",
  "schemaVersion": 1
}
```

**Access:** Read/write: server only. No client rule, admin UI read through a controlled backend
permission. Every key change is audited.

**Queries/indexes:** Direct get by `questionId`; no collection listing from clients.

---

### 4.14 `quizzes`

**Purpose:** Assessment definition referencing questions and scoring policy.

**Document ID:** Auto ID or deterministic slug.

**Fields:** `id` string, `title` map<locale, string>, `description` map<locale, string>,
`curriculumId` string, `chapterId` string \| null, `topicIds` array<string>, `grade` number,
`subjectId` string, `type` string (`practice`, `chapter_test`, `mock`), `questionRefs`
array<`{ questionId, points, order }`> (capped), `questionCount` number, `totalPoints` number,
`timeLimitSeconds` number \| null, `attemptsAllowed` number \| null, `shuffleQuestions` boolean,
`shuffleOptions` boolean, `passingScore` number \| null, `showExplanationsAfterSubmit` boolean,
`premiumFeatureId` string \| null, `status` string, `version` string, `availableFrom` timestamp,
`availableUntil` timestamp \| null, `createdBy` string, `reviewedBy` string, `publishedAt` timestamp,
`createdAt`, `updatedAt`.

**Relationships:** References questions; attempts reference the quiz and version.

**Example:**

```json
{
  "id": "quiz_demo_001",
  "title": { "en": "Quadrilaterals Practice" },
  "curriculumId": "cbse_2026-2027_g8",
  "chapterId": "cbse_2026-2027_g8_math_ch03",
  "topicIds": ["cbse_2026-2027_g8_math_ch03_t02"],
  "grade": 8,
  "subjectId": "mathematics",
  "type": "practice",
  "questionRefs": [{ "questionId": "question_demo_001", "points": 1, "order": 1 }],
  "questionCount": 1,
  "totalPoints": 1,
  "timeLimitSeconds": null,
  "attemptsAllowed": 3,
  "shuffleQuestions": true,
  "shuffleOptions": true,
  "passingScore": null,
  "showExplanationsAfterSubmit": true,
  "premiumFeatureId": null,
  "status": "published",
  "version": "1.0.0",
  "createdBy": "demo_reviewer_001",
  "reviewedBy": "demo_reviewer_002",
  "publishedAt": "<Timestamp>",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public metadata when published; sanitized question payload delivered per active
attempt. Write: content roles. Never include answer keys or hidden question pools in client-readable
documents.

**Queries/indexes:** `curriculumId ASC, grade ASC, subjectId ASC, status ASC`;
`chapterId ASC, status ASC`; `type ASC, status ASC, publishedAt DESC`.

---

### 4.15 `attempts`

**Purpose:** One student's assessment attempt and server-scored result.

**Document ID:** Deterministic `${uid}_${quizId}_${idempotencyKey}` or an auto ID with a uniqueness
claim.

**Fields:** `id` string, `uid` string, `quizId` string, `quizVersion` string, `status` string
(`in_progress`, `submitted`, `expired`, `voided`), `startedAt` timestamp, `submittedAt` timestamp,
`durationSeconds` number, `answers` array<`{ questionId, selectedOptionIds?, numericAnswer?,
flagged? }`>, `score` number, `maxScore` number, `percentage` number, `topicBreakdown` map,
`mistakeQuestionIds` array<string>, `idempotencyKey` string, `clientContext` map (app version, locale;
no device fingerprinting), `serverValidation` map, `createdAt`, `updatedAt`.

**Relationships:** References user, quiz, questions and topics; feeds progress and mistake analysis.

**Example:**

```json
{
  "id": "attempt_demo_001",
  "uid": "demo_user_001",
  "quizId": "quiz_demo_001",
  "quizVersion": "1.0.0",
  "status": "submitted",
  "startedAt": "<Timestamp>",
  "submittedAt": "<Timestamp>",
  "durationSeconds": 95,
  "answers": [{ "questionId": "question_demo_001", "selectedOptionIds": ["c"] }],
  "score": 1,
  "maxScore": 1,
  "percentage": 100,
  "topicBreakdown": { "cbse_2026-2027_g8_math_ch03_t02": { "correct": 1, "total": 1 } },
  "mistakeQuestionIds": [],
  "idempotencyKey": "demo-attempt-key-001",
  "clientContext": { "appVersion": "0.1.0", "locale": "en" },
  "serverValidation": { "scoringVersion": "1.0.0" },
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: self, linked parent (summary), admin; assigned teacher only for assigned students.
Write: server only. Clients never set score, percentage or status.

**Queries/indexes:** `uid ASC, submittedAt DESC`; `uid ASC, quizId ASC, status ASC`;
`quizId ASC, status ASC, submittedAt DESC` for aggregate analysis.

---

### 4.16 `progress`

**Purpose:** Per-student topic progress and concept mastery summary.

**Document ID:** `${uid}_${topicId}`.

**Fields:** `uid` string, `topicId` string, `chapterId` string, `curriculumId` string, `subjectId`
string, `grade` number, `status` string (`not_started`, `in_progress`, `completed`),
`completionPercent` number, `masteryScore` number (0–100), `lastActivityAt` timestamp, `completedAt`
timestamp \| null, `timeSpentSeconds` number, `attemptCount` number, `correctCount` number,
`incorrectCount` number, `conceptMastery` map<conceptId, number>, `mistakeCount` number, `updatedAt`.

**Relationships:** References user and topic/concepts; derived from attempts and learning actions.

**Example:**

```json
{
  "uid": "demo_user_001",
  "topicId": "cbse_2026-2027_g8_math_ch03_t02",
  "chapterId": "cbse_2026-2027_g8_math_ch03",
  "curriculumId": "cbse_2026-2027_g8",
  "subjectId": "mathematics",
  "grade": 8,
  "status": "in_progress",
  "completionPercent": 40,
  "masteryScore": 62,
  "lastActivityAt": "<Timestamp>",
  "completedAt": null,
  "timeSpentSeconds": 900,
  "attemptCount": 1,
  "correctCount": 1,
  "incorrectCount": 0,
  "conceptMastery": { "quadrilaterals": 65, "angle_sum": 58 },
  "mistakeCount": 0,
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: self, linked parent, assigned teacher, admin. Write: server only, using
attempt/learning events. Do not reward raw time spent.

**Queries/indexes:** `uid ASC, subjectId ASC, updatedAt DESC`; `uid ASC, status ASC`;
`topicId ASC, status ASC` for aggregate content analytics (admin).

---

### 4.17 `xpEvents`

**Purpose:** Append-only XP ledger and audit trail.

**Document ID:** Deterministic idempotency key, e.g. `xp_${uid}_${sourceType}_${sourceId}`.

**Fields:** `id` string, `uid` string, `delta` number (can be negative for reversal),
`reason` string (`lesson_completed`, `quiz_mastery`, `improvement`, `streak`, `badge_bonus`,
`admin_adjustment`, `reversal`), `sourceType` string, `sourceId` string, `idempotencyKey` string,
`balanceAfter` number, `createdBy` string (`system`, function name, or admin uid), `reversedByEventId`
string \| null, `metadata` map, `createdAt`.

**Relationships:** References user and source event. Drives `studentProfiles.xpTotal` and level.

**Example:**

```json
{
  "id": "xp_demo_user_001_attempt_attempt_demo_001",
  "uid": "demo_user_001",
  "delta": 20,
  "reason": "quiz_mastery",
  "sourceType": "attempt",
  "sourceId": "attempt_demo_001",
  "idempotencyKey": "xp-attempt-demo-001",
  "balanceAfter": 120,
  "createdBy": "submitAttempt",
  "reversedByEventId": null,
  "metadata": { "score": 1, "maxScore": 1 },
  "createdAt": "<Timestamp>"
}
```

**Access:** Read: self, admin. Write: server only. No client updates or deletes. Reversals are new
events.

**Queries/indexes:** `uid ASC, createdAt DESC`; `sourceType ASC, sourceId ASC`;
deterministic document ID provides idempotency.

---

### 4.18 `coinTransactions`

**Purpose:** Append-only GyaniCoin ledger.

**Document ID:** Deterministic idempotency key, e.g. `coin_${uid}_${sourceType}_${sourceId}`.

**Fields:** `id` string, `uid` string, `delta` number, `reason` string (`achievement`, `badge`,
`contest_reward`, `redemption`, `reversal`, `admin_adjustment`), `sourceType` string, `sourceId`
string, `idempotencyKey` string, `balanceAfter` number, `status` string (`posted`, `reversed`),
`reversalOf` string \| null, `createdBy` string, `metadata` map, `createdAt`.

**Relationships:** References user; redemptions create negative transactions; balances reconcile to
`studentProfiles.coinBalance`.

**Example:**

```json
{
  "id": "coin_demo_user_001_achievement_badge_first_step",
  "uid": "demo_user_001",
  "delta": 10,
  "reason": "badge",
  "sourceType": "userBadge",
  "sourceId": "demo_user_001_first_step",
  "idempotencyKey": "coin-badge-first-step-demo-user-001",
  "balanceAfter": 10,
  "status": "posted",
  "reversalOf": null,
  "createdBy": "awardBadge",
  "metadata": {},
  "createdAt": "<Timestamp>"
}
```

**Access:** Read: self, linked parent (summary), admin. Write: server only. Coins are not transferable.

**Queries/indexes:** `uid ASC, createdAt DESC`; `status ASC, createdAt DESC` for reconciliation;
deterministic document ID for idempotency.

---

### 4.19 `badges`

**Purpose:** Badge definitions and unlock criteria.

**Document ID:** Badge slug (`first_step`, `math_wizard`, `science_genius`, `gyani_scholar`,
`consistent_learner`, `ultimate_gyani`).

**Fields:** `id` string, `slug` string, `name` map<locale, string>, `description` map<locale, string>,
`category` string (`milestone`, `subject`, `consistency`, `mastery`, `special`), `criteria` map
(versioned rules), `iconKey` string, `rarity` string, `isActive` boolean, `availableFrom` timestamp,
`availableUntil` timestamp \| null, `createdAt`, `updatedAt`.

**Relationships:** Awarded through `userBadges`.

**Example:**

```json
{
  "id": "first_step",
  "slug": "first_step",
  "name": { "en": "First Step", "hi": "पहला कदम" },
  "description": { "en": "Complete your first verified learning activity." },
  "category": "milestone",
  "criteria": { "version": 1, "type": "first_completed_topic" },
  "iconKey": "badge_first_step",
  "rarity": "common",
  "isActive": true,
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when active. Write: admin. Criteria changes must not retroactively grant
coins without a migration decision.

**Queries/indexes:** `isActive ASC, category ASC, slug ASC`.

---

### 4.20 `userBadges`

**Purpose:** Badge award record per student.

**Document ID:** `${uid}_${badgeId}`.

**Fields:** `uid` string, `badgeId` string, `awardedAt` timestamp, `sourceEventId` string,
`progressSnapshot` map, `seenAt` timestamp \| null, `createdAt`.

**Relationships:** References user and badge definition; source event references the verifying
attempt/action.

**Example:**

```json
{
  "uid": "demo_user_001",
  "badgeId": "first_step",
  "awardedAt": "<Timestamp>",
  "sourceEventId": "progress_demo_topic_complete",
  "progressSnapshot": { "completedTopics": 1 },
  "seenAt": null,
  "createdAt": "<Timestamp>"
}
```

**Access:** Read: self, linked parent, admin; optional public display only if the student opted in and
the badge is marked public-safe. Write: server only.

**Queries/indexes:** `uid ASC, awardedAt DESC`; `badgeId ASC, awardedAt DESC` for rarity analytics.

---

### 4.21 `leaderboards`

**Purpose:** Leaderboard metadata plus public entries and a private identity mapping.

**Document ID:** Period/scope ID, e.g. `weekly_2026_w50_cbse_g8_math`.

**Metadata fields:** `id` string, `scope` string (`weekly`, `monthly`, `class`, `board`, `subject`,
`improvement`), `periodStart` timestamp, `periodEnd` timestamp, `boardId` string \| null, `grade`
number \| null, `subjectId` string \| null, `status` string (`draft`, `published`, `archived`),
`entryCount` number, `lastComputedAt` timestamp, `createdAt`, `updatedAt`.

**Subcollection `entries/{anonymousId}`:** `anonymousId` string, `anonymousName` string, `score`
number, `rank` number, `improvement` number, `badgeIds` array<string> (public-safe), `updatedAt`
timestamp. **No `uid` in this document.**

**Subcollection `privateEntries/{anonymousId}`:** `anonymousId`, `uid`, `computedAt`; admin/server
only. This prevents leaking student identity through a public entry document.

**Relationships:** References users only in the private mapping; scores derive from verified events.

**Example metadata:**

```json
{
  "id": "weekly_2026_w50_cbse_g8_math",
  "scope": "weekly",
  "periodStart": "<Timestamp>",
  "periodEnd": "<Timestamp>",
  "boardId": "cbse",
  "grade": 8,
  "subjectId": "mathematics",
  "status": "published",
  "entryCount": 100,
  "lastComputedAt": "<Timestamp>",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Example public entry:**

```json
{
  "anonymousId": "anon_demo_001",
  "anonymousName": "Bright Falcon 42",
  "score": 320,
  "rank": 1,
  "improvement": 45,
  "badgeIds": ["first_step"],
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public entries only when leaderboard published and the student opted in; private
mapping is server/admin only. Write: server only. Younger-class leaderboards may remain disabled by
configuration.

**Queries/indexes:** Entries subcollection: `score DESC, updatedAt ASC`; `rank ASC`;
`improvement DESC`. Private entries: direct get by anonymous ID; admin query by `uid`.

---

### 4.22 `rewardCatalog`

**Purpose:** Configurable rewards redeemable with GyaniCoins.

**Document ID:** Reward slug (`premium_7_days`, `revision_pack`).

**Fields:** `id` string, `slug` string, `name` map<locale, string>, `description` map<locale, string>,
`type` string (`premium_days`, `content_pack`, `badge`, `cosmetic`), `costCoins` number,
`entitlementTemplate` map, `stock` number \| null, `perUserLimit` number, `eligibility` map
(`minLevel`, `gradeMin`, `gradeMax`), `isActive` boolean, `availableFrom` timestamp,
`availableUntil` timestamp \| null, `imageAssetId` string \| null, `terms` map, `createdAt`,
`updatedAt`.

**Relationships:** Redeemed through `rewardRedemptions`; may create an entitlement.

**Example:**

```json
{
  "id": "premium_7_days",
  "slug": "premium_7_days",
  "name": { "en": "7 days of Premium" },
  "description": { "en": "Unlock premium revision tools for one week." },
  "type": "premium_days",
  "costCoins": 500,
  "entitlementTemplate": { "features": ["premium_revision"], "durationDays": 7 },
  "stock": null,
  "perUserLimit": 2,
  "eligibility": { "minLevel": 5, "gradeMin": 6, "gradeMax": 12 },
  "isActive": true,
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: public when active. Write: admin. Costs and values are configuration, not hardcoded
in UI.

**Queries/indexes:** `isActive ASC, type ASC, costCoins ASC`.

---

### 4.23 `rewardRedemptions`

**Purpose:** Auditable reward redemption request and fulfilment.

**Document ID:** Deterministic idempotency key or auto ID with a uniqueness claim.

**Fields:** `id` string, `uid` string, `rewardId` string, `costCoins` number, `status` string
(`pending`, `fulfilled`, `rejected`, `reversed`), `idempotencyKey` string, `entitlementId` string \|
null, `requestedAt` timestamp, `fulfilledAt` timestamp, `reversedAt` timestamp, `reason` string,
`createdAt`, `updatedAt`.

**Relationships:** References user, reward and optional entitlement; creates a negative coin
transaction.

**Example:**

```json
{
  "id": "redemption_demo_001",
  "uid": "demo_user_001",
  "rewardId": "premium_7_days",
  "costCoins": 500,
  "status": "fulfilled",
  "idempotencyKey": "redeem-demo-001",
  "entitlementId": "entitlement_demo_001",
  "requestedAt": "<Timestamp>",
  "fulfilledAt": "<Timestamp>",
  "reason": "",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: self, linked parent, admin. Write: server only, transactionally with the coin ledger
and entitlement.

**Queries/indexes:** `uid ASC, createdAt DESC`; `status ASC, createdAt ASC` for fulfilment queues;
`rewardId ASC, status ASC`.

---

### 4.24 `subscriptions`

**Purpose:** Paid subscription state from an approved payment provider.

**Document ID:** Provider subscription ID (preferred) or auto ID.

**Fields:** `id` string, `uid` string (beneficiary), `parentUid` string \| null (purchaser),
`planId` string, `provider` string (`razorpay`), `providerSubscriptionId` string,
`providerCustomerId` string \| null, `status` string (`created`, `active`, `past_due`, `cancelled`,
`expired`, `refunded`), `currentPeriodStart` timestamp, `currentPeriodEnd` timestamp,
`cancelAtPeriodEnd` boolean, `priceSnapshot` map (`amountMinor`, `currency`, `interval`),
`createdAt`, `updatedAt`, `cancelledAt` timestamp \| null, `metadata` map.

**Relationships:** References user/parent; creates/updates entitlements. Never contains card data.

**Example:**

```json
{
  "id": "sub_demo_provider_001",
  "uid": "demo_user_001",
  "parentUid": "demo_parent_001",
  "planId": "premium_monthly_demo",
  "provider": "razorpay",
  "providerSubscriptionId": "sub_demo_provider_001",
  "providerCustomerId": null,
  "status": "active",
  "currentPeriodStart": "<Timestamp>",
  "currentPeriodEnd": "<Timestamp>",
  "cancelAtPeriodEnd": false,
  "priceSnapshot": { "amountMinor": 0, "currency": "INR", "interval": "month" },
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>",
  "cancelledAt": null,
  "metadata": {}
}
```

**Access:** Read: beneficiary, linked parent/purchaser, admin (limited). Write: server only. Webhook
processing is signature-verified and idempotent.

**Queries/indexes:** `uid ASC, status ASC`; `status ASC, currentPeriodEnd ASC` for renewal/expiry
jobs; deterministic provider ID for webhook replay protection.

---

### 4.25 `entitlements`

**Purpose:** Unified access grants from subscriptions, rewards, trials or admin actions.

**Document ID:** Auto ID or deterministic source-based ID.

**Fields:** `id` string, `uid` string, `source` string (`subscription`, `reward`, `admin_grant`,
`trial`), `sourceId` string, `features` array<string>, `status` string (`active`, `expired`,
`revoked`), `validFrom` timestamp, `validUntil` timestamp, `grantedAt` timestamp, `revokedAt`
timestamp \| null, `idempotencyKey` string, `createdAt`, `updatedAt`.

**Relationships:** References user and source record. Access checks read active entitlements by user
and time.

**Example:**

```json
{
  "id": "entitlement_demo_001",
  "uid": "demo_user_001",
  "source": "reward",
  "sourceId": "redemption_demo_001",
  "features": ["premium_revision"],
  "status": "active",
  "validFrom": "<Timestamp>",
  "validUntil": "<Timestamp>",
  "grantedAt": "<Timestamp>",
  "revokedAt": null,
  "idempotencyKey": "entitlement-redemption-demo-001",
  "createdAt": "<Timestamp>",
  "updatedAt": "<Timestamp>"
}
```

**Access:** Read: self, linked parent, admin. Write: server only. Never infer premium from a client
flag.

**Queries/indexes:** `uid ASC, status ASC, validUntil ASC`; `source ASC, sourceId ASC`;
`status ASC, validUntil ASC` for expiry jobs.

---

### 4.26 `notifications`

**Purpose:** In-app notifications (future email/push channels).

**Document ID:** Auto ID.

**Fields:** `id` string, `uid` string, `type` string (`achievement`, `assessment`, `subscription`,
`system`, `safety`), `title` map<locale, string>, `body` map<locale, string>, `actionUrl` string \|
null, `payload` map, `channel` string (`in_app`, `email`, `push`), `status` string (`unread`, `read`,
`archived`), `createdAt`, `readAt` timestamp \| null, `expiresAt` timestamp \| null.

**Relationships:** References user. Avoid sensitive content in push/email previews.

**Example:**

```json
{
  "uid": "demo_user_001",
  "type": "achievement",
  "title": { "en": "Badge unlocked" },
  "body": { "en": "You earned First Step." },
  "actionUrl": "/achievements",
  "payload": { "badgeId": "first_step" },
  "channel": "in_app",
  "status": "unread",
  "createdAt": "<Timestamp>",
  "readAt": null,
  "expiresAt": null
}
```

**Access:** Read: self. Update: self may set `readAt`/`archived` only. Create: server only.

**Queries/indexes:** `uid ASC, status ASC, createdAt DESC`; `uid ASC, createdAt DESC`.

---

### 4.27 `auditLogs`

**Purpose:** Append-only audit trail for privileged and security-sensitive actions.

**Document ID:** Auto ID.

**Fields:** `id` string, `actorUid` string, `actorRole` string, `action` string, `targetType` string,
`targetId` string, `requestId` string, `ipHash` string \| null, `userAgentHash` string \| null,
`beforeHash` string \| null, `afterHash` string \| null, `summary` string, `metadata` map,
`createdAt`.

**Relationships:** References actor user; targets arbitrary records by type/ID. Keep payloads minimal
and redacted.

**Example:**

```json
{
  "actorUid": "demo_admin_001",
  "actorRole": "admin",
  "action": "content.publish",
  "targetType": "topic",
  "targetId": "cbse_2026-2027_g8_math_ch03_t02",
  "requestId": "req_demo_001",
  "beforeHash": "sha256:demo-before",
  "afterHash": "sha256:demo-after",
  "summary": "Published reviewed topic.",
  "metadata": { "reviewId": "review_demo_001" },
  "createdAt": "<Timestamp>"
}
```

**Access:** Read: admin with audit permission, through a controlled interface. Write: server only. No
client updates or deletes. Retention per legal review.

**Queries/indexes:** `actorUid ASC, createdAt DESC`; `targetType ASC, targetId ASC, createdAt DESC`;
`action ASC, createdAt DESC`.

---

### 4.28 `platformSettings`

**Purpose:** Versioned platform configuration, feature flags and policy references.

**Document IDs:**

- `public` — safe for all clients (maintenance mode, enabled boards/grades/languages, public feature
  flags, policy versions).
- `private` — admin/server only (rate limits, reward rules, AI safety config, internal feature flags).
- Additional named docs for versioned settings if needed.

**Fields:** `key` string, `value` map, `version` string, `updatedBy` string, `updatedAt` timestamp,
`schemaVersion` number.

**Example (`public`):**

```json
{
  "key": "public",
  "value": {
    "appStatus": "development",
    "mvpScope": {
      "boardId": "cbse",
      "grades": [6, 7, 8],
      "subjects": ["mathematics", "science"],
      "languages": ["en", "hi"]
    },
    "maintenanceMode": false,
    "policyVersions": { "terms": "2026-12-01", "privacy": "2026-12-01" }
  },
  "version": "1.0.0",
  "updatedBy": "demo_admin_001",
  "updatedAt": "<Timestamp>",
  "schemaVersion": 1
}
```

**Access:** Read: `public` for everyone; `private` admin only. Write: admin/server only. Never store
provider secrets, API keys or private student data here.

**Queries/indexes:** Direct get by document ID.

### 4.29 `gradeConfigs` and `streams` (Phase 5B, implemented emulator-only)

- `gradeConfigs/{boardId}_g{grade}`: `boardId`, `grade` (1–12), `displayOrder`,
  `labelEn/labelHi`, `streamIds[]` (references), `status` (`active`/`archived`),
  server timestamps. Created only by callables; default-deny for clients.
- `streams/{code}`: `code` slug, `nameEn/nameHi`, descriptions, `sortOrder`,
  `status` (`active`/`archived`), server timestamps. Senior-secondary only in
  validation (curricula require stream for 11–12, forbid ≤10); stream choice never
  implies age eligibility.
- Admin-created `boards`/`subjects`/`curricula` keep seeded field shapes and add
  `code`, localized name/description fields, `category`/`region` (boards), `streamId`
  (curricula). New records default to private drafts. Composite indexes for
  `users`, `gradeConfigs`, `curricula` admin queries are declared in
  `firestore.indexes.json` (local only, not deployed). See
  `docs/CURRICULUM_ARCHITECTURE.md`.

## 5. Sensitive-data separation summary

| Data class                       | Location                           | Client exposure                      |
| -------------------------------- | ---------------------------------- | ------------------------------------ |
| Answer keys/rubrics              | `questionKeys`                     | Never                                |
| Firebase Admin credentials       | Secret manager/environment         | Never                                |
| Payment secrets/card data        | Secret manager/provider            | Never                                |
| AI API keys                      | Secret manager/environment         | Never                                |
| Consent evidence/identity docs   | Private Cloud Storage + reference  | Authorized guardians/admin only      |
| Student identity on leaderboards | `leaderboards/{id}/privateEntries` | Server/admin only                    |
| Account email/phone              | `users`                            | Self/admin only                      |
| Assessment raw answers           | `attempts`                         | Self/parent summary/admin            |
| Ledgers and entitlements         | Dedicated collections              | Read-only to owner where appropriate |
| Audit logs                       | `auditLogs`                        | Admin with permission only           |

## 6. Proposed index summary

Phase 2 should create only indexes justified by real queries and emulator tests:

- `users`: `role + accountStatus + createdAt`
- `studentProfiles`: `boardId + grade + updatedAt`; `schoolId + grade + updatedAt`
- `parentLinks`: `studentUid + status`; `parentUid + status`; `invitationId`
- `consents`: `subjectUid + consentType + createdAt`; `guardianUid + createdAt`; `status + expiresAt`
- `curricula`: `boardId + academicYear + grade + status`; `status + updatedAt`
- `chapters`: `curriculumId + subjectId + status + order`; `boardId + grade + subjectId + status`
- `topics`: `chapterId + status + order`; `curriculumId + subjectId + status + order`;
  `grade + subjectId + difficulty + status`
- `concepts`: `subjectId + isActive`
- `contentAssets`: `topicId + status + order`; `curriculumId + type + status`; `language + status`
- `questions`: `topicId + status + difficulty`; `curriculumId + grade + subjectId + status`
- `quizzes`: `curriculumId + grade + subjectId + status`; `chapterId + status`; `type + status + publishedAt`
- `attempts`: `uid + submittedAt`; `uid + quizId + status`; `quizId + status + submittedAt`
- `progress`: `uid + subjectId + updatedAt`; `uid + status`; `topicId + status`
- `xpEvents`: `uid + createdAt`; `sourceType + sourceId`
- `coinTransactions`: `uid + createdAt`; `status + createdAt`
- `badges`: `isActive + category`
- `userBadges`: `uid + awardedAt`; `badgeId + awardedAt`
- `leaderboards`: `status + periodEnd`; entries `score + updatedAt`; entries `improvement`
- `rewardCatalog`: `isActive + type + costCoins`
- `rewardRedemptions`: `uid + createdAt`; `status + createdAt`; `rewardId + status`
- `subscriptions`: `uid + status`; `status + currentPeriodEnd`
- `entitlements`: `uid + status + validUntil`; `source + sourceId`; `status + validUntil`
- `notifications`: `uid + status + createdAt`; `uid + createdAt`
- `auditLogs`: `actorUid + createdAt`; `targetType + targetId + createdAt`; `action + createdAt`

## 7. Open schema questions

- Exact consent evidence storage and retention.
- Whether attempts should use top-level documents or a per-user subcollection at scale.
- Whether `progress` should be topic-level, concept-level, or both (current: topic with a concept
  mastery map).
- Leaderboard snapshot granularity and retention.
- School/institution collections and memberships.
- Data residency and backup strategy.
- Whether teachers need a separate `teacherProfiles` collection (not currently listed).
- Final pricing and entitlement feature identifiers.

These decisions should be recorded in [DECISIONS.md](DECISIONS.md) before Phase 2 implementation.

## 8. Competitive examination programs (proposed — not implemented)

Owner direction (2026-12-11): after the school-education MVP, GyaniChacha may add competitive
examination preparation — JEE Main, JEE Advanced, NEET UG, foundation courses, Class 11–12
preparation batches and dropper batches, previous-year questions (PYQs), daily practice problems
(DPPs), full-length mocks, exam-specific marking schemes, performance analytics, and a future
**Mission Achievers** dashboard theme. **Nothing in this section is implemented.** It is a schema
proposal only; the school MVP (board/class/subject, §4) remains unchanged.

### 8.1 Separation principle

Programs are **not** permanently tied to a school grade or board. A program targets an
examination; courses/batches may optionally reference school `subjects`/`topics` and may carry
convenience hints (e.g. “typically Class 11”), but enrollment, attempts and scoring must work for
any learner profile (including droppers with no current class). School curricula (§4.6–4.14) and
exam programs share question/attempt infrastructure only through explicit references.

### 8.2 Proposed collections

| Collection              | Purpose                                                                    | Key fields                                                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `examPrograms`          | One per exam product (`jee-main`, `jee-advanced`, `neet-ug`, `foundation`) | `code`, `titleByLocale`, `examBody`, `status` (draft/published)                                                                                                                 |
| `examCourses`           | Structured course inside a program (may span subjects)                     | `programId`, `titleByLocale`, `subjectIds[]`, `topicIds[]` (optional refs), `language`, `status`                                                                                |
| `examBatches`           | Cohort/batch of a course (Class 11 batch, dropper batch, …)                | `courseId`, `programId`, `cohortLabel`, `startsOn`, `enrollmentStatus`, `capacity`                                                                                              |
| `examAssessmentConfigs` | Per-exam config: marking scheme + paper pattern                            | `programId`, `markingScheme` (e.g. JEE Main `{correct:4, wrong:-1, unattempted:0}`; NEET UG per official pattern at authoring time), `sections[]`, `durationMinutes`, `version` |
| `programEnrollments`    | Learner ↔ program/batch                                                    | `uid`, `programId`, `batchId`, `targetExamYear`, `status`, `enrolledAt`                                                                                                         |
| `programQuestions`      | Exam-tagged questions (PYQ/DPP/mock pools)                                 | `programId`, `courseId?`, `subjectId`, `topicId?`, `kind` (`pyq`/`dpp`/`mock`/`practice`), `sourceYear?`, `status`, `difficulty`                                                |
| `programQuestionKeys`   | Answer keys/marking for program questions — server-only, mirrors §4.13     | `questionId`, key/rubric fields (never client-readable)                                                                                                                         |
| `programQuizzes`        | DPP sets, chapter drills, full-length mocks assembled from pools           | `programId`, `batchId?`, `configVersion`, `kind`, `questionIds[]` or pool rule, `status`, `publishedAt`                                                                         |
| `programAttempts`       | Server-scored attempts with exam marking                                   | `uid`, `programId`, `quizId`, `status`, `score`, `maxScore`, `sectionScores`, `submittedAt` (raw answers server-side only, cf. §4.15)                                           |
| `programProgress`       | Per-learner program analytics (accuracy, PYQ coverage, mock trend)         | `uid`, `programId`, `subjectStats`, `updatedAt`                                                                                                                                 |

Assessment reuse: `quizzes`/`attempts` (§4.14–4.15) may be extended with optional `programId`, or
the `program*` pair above may be used when exam scoring differs materially. Decide before any
implementation; do not overload school fields with exam semantics.

### 8.3 Rules and indexes (future, when implemented)

- Published programs/courses/quizzes readable like public curriculum (`status == "published"`,
  plus `visibility == "public"` where the content rule requires it); everything else denied.
- `programQuestionKeys` unreadable/unwritable by every client (same guarantee as `questionKeys`).
- Attempts/enrollments/progress: owner-only reads; writes via server functions only (scoring is
  server-authoritative; marking schemes come from the versioned `examAssessmentConfigs` doc,
  never from the client).
- Proposed indexes (only with real queries + emulator tests): `programQuestions: programId +
kind + status`; `programQuizzes: programId + kind + status + publishedAt`;
  `programAttempts: uid + programId + submittedAt`; `programEnrollments: uid + programId + status`;
  `examBatches: courseId + enrollmentStatus`.

### 8.4 Open questions before any implementation

- Official marking schemes/patterns must be transcribed from current exam notices at authoring
  time and versioned (never hard-coded from memory).
- PYQ licensing/source rights and solution authorship.
- Whether dropper/batch cohorts need teacher/mentor roles beyond §4 roles.
- Mission Achievers theme: grade-independent workspace; must not reuse Future Achievers (10–12)
  assumptions (timetable by class time, stream labels, etc.).

## 9. CMS collections (Phase 5C–5I, implemented v0.12.0)

See `docs/CMS_ARCHITECTURE.md` for the full model. Summary of new collections (all callable-only;
client rules deny by default except pre-existing chapters/topics/questions reads):

- `contributorApplications/{uid}` — application + status + scopes snapshot.
- `contributorProfiles/{uid}` — approved scopes + contributor status.
- `contentRevisions/{contentId}-r{n}` — versioned revisions for video/note/lesson/resource/
  question/question_set; immutable once submitted/approved/published.
- `questionKeys/{revisionId}` — answer keys, never on the revision doc.
- `assets/{assetId}` — upload intent + verification state (bytes in Storage `pending/{uid}/…`).
- `publishedContent/{contentId}` — publication projection (Phase 6 student APIs will consume).
- `importJobs/{hash}` — bulk import runs with per-row results.
- `notifications/{id}` — existing collection, now written by CMS workflow events.

Indexes added: contentRevisions (type/contributorUid/curriculumId + status + updatedAt),
contributorApplications (status, createdAt), publishedContent (type, curriculumId),
importJobs (createdByUid, createdAt), notifications (uid, createdAt).
