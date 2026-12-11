# Account Architecture (Phase 4B.3)

**Status:** Implemented emulator-first (2026-12-11). Server-side provisioning via Cloud
Functions callables (Admin SDK). No cloud deployment; synthetic verification is an
emulator-only test fixture, never real guardian verification.

## 1. Account types

| Account type                     | Auth identity               | Firestore record                                                        | Notes                                                                                                                  |
| -------------------------------- | --------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Independent adult learner        | Firebase Auth user          | `users/{uid}` role `student`, `accountKind: adult-learner`              | Self-declared 18+ at registration; not verified proof of age                                                           |
| Parent / guardian                | Firebase Auth user          | `users/{uid}` role `parent`, `accountKind: parent`                      | One parent account may hold many learner links                                                                         |
| Guardian-managed learner         | **None**                    | `studentProfiles/{learnerId}` (`accountKind: guardian-managed-learner`) | Profile ID is server-generated from parent+idempotency key, independent of any Auth UID; no independent minor auth yet |
| Future independent minor learner | Firebase Auth user (future) | `users/{uid}` + `studentProfiles/{uid}`                                 | Reserved (Phase 4B.4+); none created now                                                                               |

Age is never inferred from grade, board, JEE/NEET selection or Google profile data. No dates
of birth or identity documents are collected in this phase. Users can never self-assign
admin/teacher/reviewer: provisioning sets only `student`/`parent` server-side, and strict
input schemas reject extra privilege fields.

## 2. Provisioning flow (server-authoritative)

All mutations go through callables in `functions/src/modules/accounts/provisioning.ts`
(Admin SDK only; callable input is zod-validated strictly; email comes from the verified
Auth token, verified-email is required):

1. `requestAccountProvisioning({ accountType, interfaceLanguage? })` — idempotent transaction
   creating `users/{uid}` (role, accountKind, status `active`, providers, server timestamps)
   - audit log; sets the role **custom claim** server-side. Re-provisioning returns the
     existing document unchanged — a student cannot escalate to parent (or vice versa) by
     re-calling with another type.
2. `getMyAccount()` — provisioning status for the account page.
3. `createGuardianLearnerProfile({ displayName, idempotencyKey })` — parent-only; atomically
   creates `studentProfiles/{learnerId}` (`pending_consent`), `parentLinks/{parentUid}_{learnerId}`
   (`pending`, permissions viewProgress=false), `consents/consent_{learnerId}`
   (`pending_verification` with history) + audit. Repeating the idempotency key returns the
   existing profile.
4. `syntheticVerifyGuardian({ learnerId })` — **emulator-only fixture** (backend guard:
   demo project + emulator runtime). Records `synthetic_emulator_fixture` verification and
   moves consent to `pending_consent`. Takes no client "verified" flag.
5. `grantLearnerConsent` / `declineLearnerConsent` / `withdrawLearnerConsent` — guardian
   decisions enforcing the state machine (see `PARENTAL_CONSENT.md`); each appends history
   and an audit entry, and updates link/profile status in the same transaction.
6. `getGuardianDashboard()` — server computes per-learner effective access
   (active link ∧ granted ∧ unexpired consent ∧ active profile) scoped to the caller's
   `parentUid`; unrelated learners are never enumerated.

Every callable refuses outside the synthetic emulator environment
(`isSyntheticEmulatorEnvironment`): demo project **and** emulator runtime signals required.

## 3. Data model (existing collections, adapted)

- **`users/{uid}`** — + `accountKind` (`adult-learner` | `parent`). Role/status server-owned.
- **`studentProfiles/{learnerId}`** — for guardian-managed learners the document ID is the
  learner profile ID (not an Auth UID); fields: `accountKind`, `guardianUid`, `status`
  (`pending_consent`/`active`/`suspended`), `consentId`, `ageBand: guardian_managed`
  (dev marker; no age inferred), null board/grade/academicYear, zeroed economy fields.
- **`parentLinks/{parentUid}_{learnerId}`** — existing shape; created `pending` with
  `viewProgress: false`; `active` only on grant; `revoked` on decline/withdraw.
- **`consents/consent_{learnerId}`** — deterministic ID; `status`, `policyVersion`
  (`dev-2026-12-11`), `verificationMethod`/`verificationReference` (synthetic fixture only),
  `grantedAt`/`withdrawnAt`/`expiresAt`, append-only `history[]`.
- **`auditLogs/{autoId}`** — provisioning, creation and every consent transition.

Firestore rules: clients write none of the above relationship/consent/role fields (existing
deny-by-default + server-only writes preserved). `hasActiveParentLink` was strengthened to
require granted, unexpired consent (`consent_{studentId}`) in addition to an active link.
Rule changes are emulator-tested only — **not deployed**.

## 4. Interfaces

- `/account` — temporary summary + provisioning panel (choose adult-learner or parent after
  email verification; server decides the outcome).
- `/parent` — parent dashboard foundation: add fictional learner, synthetic-verify (dev),
  grant/decline/withdraw, per-learner effective-access display. All synthetic workflows are
  labelled development-only. No academic progress dashboard yet.

## 5. Security invariants

- Admin SDK bypasses rules → every callable re-checks identity, verified email, provisioned
  role (from the `users` document, not claims alone) and link ownership server-side.
- Selecting “parent” at registration grants nothing about any existing learner; linkage only
  ever exists by server creation under the caller's own UID.
- Withdrawn/declined/expired consent denies both callable access computation and direct
  Firestore reads (rules). Session revocation/cached-data/deletion/retention requirements for
  production are documented in `docs/PARENTAL_CONSENT.md` §5 — not yet implemented.
