# Admin Architecture (Phase 5A)

**Status:** Implemented emulator-first (2026-12-11). Read-only admin foundation:
overview aggregates, account directory, audit log view. No curriculum CRUD (later
subphases), no role-editing endpoints, no public admin registration.

## 1. Roles and permissions

Existing role identifiers are extended, not replaced (`src/types/domain.ts`,
`functions/src/types/domain.ts`):

| Role                             | Source                    | Permissions (server-evaluated)                                                                        |
| -------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `super-admin`                    | Bootstrap only            | all: admin.access, admin.overview, users.read, audit.read, content.read/write/review, admin.bootstrap |
| `admin`                          | Bootstrap / seed          | admin.access, admin.overview, users.read, audit.read, content.read                                    |
| `editor`                         | Bootstrap                 | admin.access, content.read, content.write (future modules)                                            |
| `reviewer`                       | Bootstrap / seed          | admin.access, content.read, content.review (future modules)                                           |
| `student` / `parent` / `teacher` | Registration/provisioning | none                                                                                                  |

Permission logic lives in `functions/src/modules/admin/permissions.ts` (pure, unit-tested).
Roles are stored on `users/{uid}` and mirrored as the `role` custom claim by trusted
server operations only. Registration/provisioning can never create admin roles; there is
no HTTP endpoint that accepts a client-supplied role.

## 2. Callables (all emulator-guarded, Admin SDK)

Every callable rechecks: emulator-only runtime → authenticated → verified email →
provisioned active `users` doc → permission for the stored role.

- `getAdminContext` — uid, role, permissions, isSuperAdmin (admin.access).
- `getAdminOverview` — bounded `count()` aggregates (learners incl. guardian-managed
  profiles, parents, administrators, boards, curricula, published, pending reviews) +
  last 10 audit entries (action/actor/time only). No document scans returned.
- `listAdminUsers({role?, status?, limit≤50, cursor?})` — paginated minimal directory
  rows (uid, displayName, role, accountKind, status, emailVerified, createdAt).
  **Email, tokens, photoURLs and consent evidence are never returned.**
- `listAdminAuditLogs({limit≤50, cursor?})` — paginated audit entries
  (action, actorUid, subjectUid, source, createdAt).

Unauthorized field modification is impossible by construction: strict zod schemas reject
extra keys (e.g. `role`, `xpTotal`) on every input.

## 3. Routes & shell

`/[locale]/admin` (overview), `/admin/users`, `/admin/audit-logs`, `/admin/login`
(sign-in with post-login redirect to `/admin`). The shell
(`src/components/admin/admin-shell.tsx`) renders nothing protected until
`getAdminContext` succeeds: unauthenticated → `/login`, unverified → verification panel,
non-admin/suspended → denied panel. Sidebar modules beyond Overview/Users/Audit Logs are
labelled “Soon” and are inert placeholders (no fake controls): boards, classes/streams,
subjects, chapters/topics, videos, notes, question bank, content review, bulk import,
settings — curriculum CRUD is later subphases (5B+), competitive programs remain
independent future programs.

## 4. Curriculum readiness

Existing schema is preserved (`boards`, `curricula`, `subjects`, `chapters`, `topics`,
`concepts`, `contentAssets`, `questions`…). Future admin modules will manage programs,
boards, classes, streams, subjects, chapters, topics, multilingual resources, academic
years and curriculum versions on that schema; nothing was duplicated in 5A.

## 5. Curriculum modules (Phase 5B)

Boards, Classes & streams, Streams, Subjects and Curriculum sidebar modules are live
(`docs/CURRICULUM_ARCHITECTURE.md`): server callables enforce the same permission matrix
(writes = `content.write` for super-admin/editor; admin role remains read-only here,
reviewer read-only), transactional slug uniqueness, archive dependency guards and audit
logging. Chapters/topics/videos/notes/question-bank/review/import/settings remain
coming-soon placeholders for later subphases.

## 6. Testing evidence

Unit permission matrix (4 tests); emulator integration (9 tests: unauthenticated,
student denial, unverified rejection, super-admin context, editor permission-scoping,
overview counts, pagination + field exclusion, audit access, suspended-admin denial);
browser drive 8/8 incl. real CLI bootstrap (promote + idempotent re-run), live-project
bootstrap refusal (exit 1), student denial UI, mobile overflow 0. See
`docs/PHASE_05A_REPORT.md`.
