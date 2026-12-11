# Firebase Security Rules

**Status:** Phase 2 foundation implemented in `firestore.rules` and `storage.rules`, and exercised
against the local Firebase Emulator Suite. The rules have **not** been deployed to a live Firebase
project. There is no production project, no billing account and no deployed Cloud Function.

**Source of truth:** the rule files themselves. This document explains intent and coverage; if the two
disagree, the rule files win and this document must be corrected.

## 1. Files and scope

| File                     | Applies to                | Default posture |
| ------------------------ | ------------------------- | --------------- |
| `firestore.rules`        | All Firestore documents   | Deny by default |
| `storage.rules`          | All Cloud Storage objects | Deny by default |
| `firestore.indexes.json` | Composite indexes         | Proposal only   |

Both rule files use `rules_version = '2'`. The final catch-all match in each file denies every path
that has no explicit policy. Adding a new collection or storage prefix therefore requires an explicit
rule and a test.

Firestore rules cannot filter fields inside a document. Any field that must never reach a client is
kept in a separate collection (for example, answer keys live in `questionKeys`, never in `questions`).

## 2. Authorization helpers (Firestore)

| Helper                     | Meaning                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| `isSignedIn()`             | `request.auth != null`                                           |
| `isAdmin()`                | Signed in and custom claim `role == "admin"`                     |
| `isReviewer()`             | Signed in and `role == "reviewer"`                               |
| `isTeacher()`              | Signed in and `role == "teacher"`                                |
| `isParent()`               | Signed in and `role == "parent"`                                 |
| `isStudent()`              | Signed in and `role == "student"`                                |
| `isOwner(id)`              | Signed in and `request.auth.uid == id`                           |
| `isPublished()`            | Existing document has `status == "published"`                    |
| `isPublicPublished()`      | Published **and** `visibility == "public"`                       |
| `changedOnly(fields)`      | An update touches only the listed fields                         |
| `createdOnly(fields)`      | A create contains only the listed fields                         |
| `hasActiveParentLink(id)`  | An active `${parentUid}_${studentUid}` link exists               |
| `isAssignedTeacher(id)`    | The teacher UID is listed in the student's `assignedTeacherIds`  |
| `hasActiveEntitlement(id)` | The user's entitlement document exists with `status == "active"` |

Role claims are necessary but not sufficient. Parent and teacher access additionally requires a
Firestore relationship check. Server code must repeat these checks; the Admin SDK bypasses rules.

## 3. Firestore policy by collection

### Public curriculum

| Collection      | Read                                                                  | Write  |
| --------------- | --------------------------------------------------------------------- | ------ |
| `boards`        | Public when `status=published` + `visibility=public`, or admin        | Denied |
| `curricula`     | Same as above                                                         | Denied |
| `subjects`      | Same as above                                                         | Denied |
| `chapters`      | Same as above                                                         | Denied |
| `topics`        | Same as above                                                         | Denied |
| `concepts`      | Same as above                                                         | Denied |
| `contentAssets` | Public published, premium published with active entitlement, or admin | Denied |

Draft, in-review, approved-but-unpublished and archived curriculum is never public. Admins may read it
for content operations. All curriculum writes are server-only in this phase.

**Query implication:** a public query must include the same filters the rule evaluates. A query for
published public topics must explicitly constrain `status` and `visibility`; otherwise Firestore
rejects the query even when every returned document would pass.

### Accounts and profiles

| Collection        | Read                                                      | Write                                                                                                             |
| ----------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `users`           | Self or admin                                             | Owner may create a student account with only approved fields; owner may update presentation fields; delete denied |
| `studentProfiles` | Self, admin, active linked parent, assigned teacher       | Owner may create with zeroed economy fields; owner may update presentation fields; delete denied                  |
| `parentLinks`     | Admin, the parent in the link, or the student in the link | Admin only (server workflows)                                                                                     |
| `consents`        | Admin, the subject, or the guardian                       | Denied (server only)                                                                                              |

A client can never set `users.role`, `accountStatus`, XP, coins, level, streak, assigned teachers or a
parent relationship. Self-created student profiles must start at `xpTotal == 0` and
`coinBalance == 0`, and may not include relationship fields.

### Assessment data

| Collection     | Read                                                 | Write  |
| -------------- | ---------------------------------------------------- | ------ |
| `questions`    | Admin, or signed-in user when published + public     | Denied |
| `questionKeys` | **Never** — no client, including admins              | Denied |
| `quizzes`      | Admin, or signed-in user when published + public     | Denied |
| `attempts`     | Admin, owner, active linked parent, assigned teacher | Denied |
| `progress`     | Admin, owner, active linked parent, assigned teacher | Denied |

Answer keys are intentionally unreachable through client rules. Server scoring must use the Admin SDK
and return only sanitized results.

### Gamification and premium access

| Collection          | Read                         | Write  |
| ------------------- | ---------------------------- | ------ |
| `xpEvents`          | Admin or the owning user     | Denied |
| `coinTransactions`  | Admin or the owning user     | Denied |
| `badges`            | Admin or public published    | Denied |
| `userBadges`        | Admin or the owning user     | Denied |
| `leaderboards`      | Admin, or public + published | Denied |
| `rewardCatalog`     | Admin, or active rewards     | Denied |
| `rewardRedemptions` | Admin or the owning user     | Denied |
| `subscriptions`     | Admin or the owning user     | Denied |
| `entitlements`      | Admin or the owning user     | Denied |

Every economy, reward, subscription and entitlement document is read-only to clients. Awarding,
spending, redeeming and revoking are future server operations; none are implemented in Phase 2.

### Notifications, audit and settings

| Collection         | Read                                     | Write                                                                |
| ------------------ | ---------------------------------------- | -------------------------------------------------------------------- |
| `notifications`    | Admin or the owning user                 | Owner may update only `readAt` and `updatedAt`; create/delete denied |
| `auditLogs`        | Admin                                    | Denied                                                               |
| `platformSettings` | Admin, or documents with `isPublic=true` | Admin only                                                           |

Platform settings are writable by admins in the current rules. Real publication policy, feature flags
and financial settings should eventually be validated more narrowly or moved behind callable
functions.

### Unlisted collections

Every unlisted path is denied for reads and writes. This includes `payments`, `schools`, `teacherLinks`,
`aiConversations` and any future collection until a reviewed policy and test exist.

## 4. Cloud Storage policy

| Path prefix                       | Read                            | Write  |
| --------------------------------- | ------------------------------- | ------ |
| `public/curriculum/**`            | Anyone                          | Denied |
| `private/drafts/**`               | Admin                           | Denied |
| `private/premium/**`              | **Nobody** through client rules | Denied |
| `private/students/{studentId}/**` | The owning student or admin     | Denied |
| Any other path                    | Denied                          | Denied |

Storage rules **cannot read Firestore**. Therefore parent and teacher relationships cannot be verified
in Storage rules. Linked parents and assigned teachers must receive short-lived server-generated signed
URLs after an authorization check in a later phase. Until that exists, only the owning student and
admins can read a student's private files.

Uploads are denied for every client in this phase. There is no quarantine path, content-type or size
validation, or malware scanning because no upload flow is enabled. Those controls must be added before
any upload feature is approved.

## 5. Emulator test coverage

`npm run test:firebase` builds the Functions package, starts Auth, Firestore, Storage and Functions,
and runs 36 tests in four files. The rules tests seed synthetic data with security rules disabled and
clear state between tests. They do not depend on `firebase:seed`.

Covered behaviours:

- Anonymous read of published public curriculum.
- Draft curriculum denied to anonymous and student clients; allowed to admin.
- Self and other-student account/profile reads.
- Private student data denied to anonymous visitors.
- Student updates limited to presentation fields; XP and coin changes denied.
- Role escalation through `update` and merge `set` denied.
- Forged XP/coin ledger writes denied.
- Entitlement changes denied.
- Leaderboard manipulation denied.
- Question keys denied to students and admins.
- Unauthorized parent and assigned/unassigned teacher access.
- Parent self-created link then read denied.
- Admin audit-log read and platform-setting update allowed; student equivalents denied.
- Public curriculum Storage reads; client uploads denied.
- Private student files, draft files, premium files and unapproved paths.
- Callable `healthCheck` and `getAuthenticatedContext` behaviour, including unauthenticated rejection.
- Emulator script safety guard rejects production, non-demo projects, disabled emulator mode and
  non-loopback hosts.

Not covered yet: list queries that must satisfy rule filters, batch/transaction abuse, rate limiting,
custom-claim freshness, App Check enforcement, signed URLs, upload validation and any future business
callable.

## 6. What the rules do **not** protect

- **Admin SDK operations.** The Admin SDK bypasses rules. Every server operation must validate the
  actor, role, relationship, input and business invariants itself.
- **Custom claim freshness.** A revoked role remains in an existing ID token until it expires or is
  refreshed. Privileged operations should re-check account state.
- **Business invariants.** Rules can enforce shape and ownership; they cannot safely implement scoring,
  idempotency, reward caps or payment verification.
- **App Check.** No attestation is enforced in Phase 2. Rules alone do not stop scripted abuse by a
  legitimately authenticated account.
- **Signed URLs.** Private media delivery for parents/teachers is not implemented.
- **Field-level secrecy inside readable documents.** Keep secrets out of readable documents.

## 7. Deployment status and next review

- Rules are validated by the emulator only.
- `firestore.indexes.json` is defined but not deployed or checked against live query plans.
- Before any production deployment, the owner must approve the project, region, billing and privacy
  posture. At that point rules should be reviewed again against real query patterns and re-run in a
  staging project.
- Any future collection or storage prefix must ship with an explicit rule and deny/allow tests in the
  same change.
