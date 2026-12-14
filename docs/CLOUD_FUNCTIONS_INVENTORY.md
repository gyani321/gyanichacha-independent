# Cloud Functions Inventory — Phase 5B.1F (prepared, NOT deployed)

**Phase 5J update (2026-12-13):** region prepared to **asia-south1** everywhere with
`minInstances: 0, maxInstances: 10, memory: "256MiB", timeoutSeconds: 60` (emulator-verified);
accounts gate split implemented (default-deny `stagingTesters/{uid}`; synthetic fixture stays
emulator-only). Generated callable list at the end of this file (`npm run functions:inventory`).
Still NOT deployed; no billing.

**Source:** `functions/src/index.ts` (83 exports), `firebase.json` (`nodejs24`, predeploy build),
`functions/package.json` (`firebase-functions ^7.4.0`, `firebase-admin ^14.6.0`, Node 24 engines).
**Global config today:** `setGlobalOptions({ region: "asia-south1", minInstances: 0, maxInstances: 10, memory: "256MiB", timeoutSeconds: 60 })`.
**Firestore location (verified):** `asia-south1` → staging region **asia-south1** (Gen2;
Tier-2 pricing region — see `SPARK_TO_BLAZE_UPGRADE.md`).

## Purpose / auth / permission / cloud suitability

Auth column: **public** = no caller auth; **verified** = signed-in + email-verified + active
account rechecked server-side on every call (shared middleware). Permissions are enforced from the
stored `users/{uid}` role (ADR-034), never from client input.

### System & auth (2) — deployable as-is

| Callable                  | Purpose                   | Auth     | Emulator-only? | Notes                     |
| ------------------------- | ------------------------- | -------- | -------------- | ------------------------- |
| `healthCheck`             | Liveness/no-secrets probe | public   | No             | Returns version/env; keep |
| `getAuthenticatedContext` | UID/role/verified context | verified | No             | Foundation for guards     |

### Accounts domain (13) — gate split implemented Phase 5J (default-deny, not deployed)

Ordinary account callables now use `assertBackendAccountAccess`: allowed in the emulator, or in
cloud staging only with `GYANICHACHA_CLOUD_STAGING_ENABLED=true` + allowlisted project + verified
email + active unexpired `stagingTesters/{uid}`. `syntheticVerifyGuardian` alone keeps the hard
emulator gate. Admin/curriculum/CMS route through the same gate (`requireAdmin` /
`loadCmsCaller`) plus stored-role permission checks. Nothing is reachable in cloud until the
approved Blaze deployment sets the flag.

| Callable                       | Purpose                                           | Auth                        | Emulator-only?                        |
| ------------------------------ | ------------------------------------------------- | --------------------------- | ------------------------------------- |
| `requestAccountProvisioning`   | Idempotent student/parent provisioning            | verified                    | **Yes (gate)**                        |
| `getMyAccount`                 | Own account state for resolver/UI                 | verified                    | **Yes (gate)**                        |
| `createGuardianLearnerProfile` | Guardian creates fictional learner                | verified (parent)           | **Yes (gate)**                        |
| `syntheticVerifyGuardian`      | Emulator fixture simulating guardian verification | verified (parent)           | **Yes — must NEVER deploy enabled**   |
| `grantLearnerConsent`          | Consent → granted                                 | verified (parent)           | **Yes (gate, via transition helper)** |
| `declineLearnerConsent`        | Consent → declined                                | verified (parent)           | **Yes (gate)**                        |
| `withdrawLearnerConsent`       | Consent → withdrawn (+ audit)                     | verified (parent)           | **Yes (gate)**                        |
| `getGuardianDashboard`         | Parent learner list + effective access            | verified (parent)           | **Yes (gate)**                        |
| `getOnboardingState`           | Onboarding progress read                          | verified (+consent recheck) | **Yes (gate)**                        |
| `saveOnboardingProgress`       | Resumable step saves                              | verified (+consent)         | **Yes (gate)**                        |
| `completeOnboarding`           | Idempotent completion                             | verified (+consent)         | **Yes (gate)**                        |
| `updateAcademicPreferences`    | Board/grade/stream/language prefs                 | verified (+consent)         | **Yes (gate)**                        |
| `getPersonalizedDashboard`     | Discriminated-status dashboard payload            | verified (+consent)         | **Yes (gate)**                        |

### Admin domain (4) — deployable as-is (permissions enforced server-side)

| Callable             | Purpose                                | Permission       |
| -------------------- | -------------------------------------- | ---------------- |
| `getAdminContext`    | Role + permission set for shell        | `admin.access`   |
| `getAdminOverview`   | Bounded counts + recent audit          | `admin.overview` |
| `listAdminUsers`     | Paginated directory (no emails/tokens) | `users.read`     |
| `listAdminAuditLogs` | Paginated audit entries                | `audit.read`     |

### Curriculum domain (26) — deployable as-is

`listBoards/createBoard/updateBoard/archiveBoard/restoreBoard`, same pattern for
`Streams`, `Subjects`, `GradeConfigs`, `Curricula`, plus `getCurriculumRecord`.
Reads: `content.read`; writes: `content.write` (super-admin/editor). Transactional slug-ID
uniqueness, reference/archive dependency guards, audit entries. New records are private drafts.

## Resource proposals for staging (review at deploy time — not applied)

Current global: region `us-central1`, `maxInstances: 10`, defaults otherwise
(256 MiB memory, 60s timeout on Gen 2 HTTP callables by default platform behavior).

| Group                                                                                          | Memory  | Timeout | minInstances | maxInstances | Rationale                                                            |
| ---------------------------------------------------------------------------------------------- | ------- | ------- | ------------ | ------------ | -------------------------------------------------------------------- |
| `healthCheck`                                                                                  | 256 MiB | 10s     | 0            | 10           | Trivial payload                                                      |
| Auth/context + account reads (`getMyAccount`, `getAdminContext`, onboarding reads, dashboards) | 256 MiB | 30s     | 0            | 10           | Small Firestore reads; cold starts acceptable for controlled staging |
| Provisioning/consent writes                                                                    | 256 MiB | 30s     | 0            | 10           | Single-doc transactions; concurrency guard is in data layer          |
| Admin overview/users/audit (bounded scans)                                                     | 512 MiB | 60s     | 0            | 5            | Count/list queries are the heaviest; cap concurrency for cost        |
| Curriculum writes (transactions)                                                               | 256 MiB | 30s     | 0            | 10           | Editorial volume is tiny in staging                                  |

Rules for the deploy change (when approved): **never** blanket-apply one config; set options per
export group in code; keep `minInstances: 0` everywhere (cold starts are acceptable for
controlled staging and are the main cost control — measured emulator cold starts of 8–17s are an
emulator artifact, cloud Gen 2 cold starts are typically far faster but still real).
`enforceAppCheck: false` is set on every callable today: flip to `true` per-function only after
App Check monitoring shows valid tokens from the staging web build (see `CLOUD_SECURITY_CHECKLIST.md`).
Logging: structured logs must never include tokens, emails in bulk, or child data (current
callables log request metadata only; audit logs store actor/subject UIDs + action).

## Cost-risk notes

- Invocations are the meter that matters first: no-cost up to 2M/month on Blaze, then
  $0.40/M. Controlled staging (tens of testers) sits far below free quotas — dominant risks are
  runaway loops/retries and oversized instances, both capped above.
- GB-seconds/CPU-seconds: free up to 400K/200K per month; egress free to 5 GB then $0.12/GB.
- Deploy-time charges (Cloud Build minutes beyond 120/day free, Artifact Registry beyond
  500 MB free) apply per deployment — deploy deliberately, prune old images (see cost doc).
- Full arithmetic: `docs/FIREBASE_COST_ESTIMATE.md`.

## Addendum — Phase 5 CMS callables (v0.12.0, emulator only, not deployed)

38 new callables in `functions/src/modules/cms/` (83 exports total): chapters/topics CRUD (10),
contributor applications + review + scopes/status + profile (7), asset intent/finalize/get (3),
content revisions create/update/get/list/submit/archive (6), review queue/start/approve/
request-changes/reject + publish/unpublish/listPublished (8), bulk import (1), notifications
list/mark (2), CMS overview counts (1). All follow the existing emulator-gated callable posture
(`requireAdmin`/synthetic gates) — cloud deployment still requires the 5B.1F gate split applied
to this expanded surface. New permission: `content.publish` (super-admin only). Contributor role
gains read-only `content.read` (structure browsing) with **no** `admin.access`.

## Generated callable inventory (Phase 5J)

<!-- GENERATED:FUNCTIONS:START -->
**Generated:** 83 callable exports from `functions/src/index.ts` (run `node scripts/generate-functions-inventory.mjs`).

- `./modules/auth/context` (1): `getAuthenticatedContext`
- `./modules/system/health` (1): `healthCheck`
- `./modules/accounts/provisioning` (8): `createGuardianLearnerProfile`, `declineLearnerConsent`, `getGuardianDashboard`, `getMyAccount`, `grantLearnerConsent`, `requestAccountProvisioning`, `syntheticVerifyGuardian`, `withdrawLearnerConsent`
- `./modules/accounts/onboarding` (4): `completeOnboarding`, `getOnboardingState`, `saveOnboardingProgress`, `updateAcademicPreferences`
- `./modules/accounts/dashboard` (1): `getPersonalizedDashboard`
- `./modules/admin/admin` (4): `getAdminContext`, `getAdminOverview`, `listAdminAuditLogs`, `listAdminUsers`
- `./modules/curriculum/curriculum` (26): `archiveBoard`, `archiveCurriculum`, `archiveGradeConfig`, `archiveStream`, `archiveSubject`, `createBoard`, `createCurriculum`, `createGradeConfig`, `createStream`, `createSubject`, `getCurriculumRecord`, `listBoards`, `listCurricula`, `listGradeConfigs`, `listStreams`, `listSubjects`, `restoreBoard`, `restoreCurriculum`, `restoreGradeConfig`, `restoreStream`, `restoreSubject`, `updateBoard`, `updateCurriculum`, `updateGradeConfig`, `updateStream`, `updateSubject`
- `./modules/cms/chapters` (10): `archiveChapter`, `archiveTopic`, `createChapter`, `createTopic`, `listChapters`, `listTopics`, `restoreChapter`, `restoreTopic`, `updateChapter`, `updateTopic`
- `./modules/cms/contributors` (7): `getContributorProfile`, `getMyContributorApplication`, `listContributorApplications`, `reviewContributorApplication`, `setContributorScopes`, `setContributorStatus`, `submitContributorApplication`
- `./modules/cms/assets` (3): `createUploadIntent`, `finalizeAsset`, `getAsset`
- `./modules/cms/content` (6): `archiveContentRevision`, `createContentRevision`, `getContentRevision`, `listContentRevisions`, `submitContentForReview`, `updateContentRevision`
- `./modules/cms/review` (8): `approveRevision`, `listPublishedContent`, `listReviewQueue`, `publishRevision`, `rejectRevision`, `requestRevisionChanges`, `startReview`, `unpublishContent`
- `./modules/cms/imports` (1): `importContentRows`
- `./modules/cms/notifications` (2): `listMyNotifications`, `markNotificationRead`
- `./modules/cms/overview` (1): `getCmsOverview`
<!-- GENERATED:FUNCTIONS:END -->
