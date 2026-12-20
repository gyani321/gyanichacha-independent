# CMS Architecture — GyaniChacha Content Management (Phase 5C–5I)

## Phase 8.3 · Current CMS

Use the [shared lifecycle](CMS_CONTENT_LIFECYCLE.md) and [authorization matrix](CMS_PERMISSION_MATRIX.md) in place of mandatory review below. Workspace results group versions by stable ID, page on that ID and expose action capabilities. The editor opens scoped detail, including private keys only when permitted. Saving a published item forks once. A transaction validates the working revision and replaces the live projection. Administrative removal and release are separate audited operations. Older phase notes follow.

**Status:** Implemented progressively in the Phase 5 sprint (v0.12.0 target). Emulator-first;
cloud accounts domain remains emulator-gated until the reviewed 5B.1F split (see inventory).

## 1. Hierarchy (single source of truth)

Board → GradeConfig (class) → Stream (optional) → Subject → Curriculum (board+grade[+stream]+subject+year)
→ Chapter → Topic → Content revisions (video / note / lesson / resource / question / question set).

Existing 5B collections/shapes are preserved; chapters/topics extend the seeded shapes
(`title/descr {en,hi}`, `order`, `estimatedMinutes`, `status`, plus `code`, `chapterNumber`,
`objectives` in CMS-created docs). No board/grade/stream/subject duplication.

**Phase 5J.2 — Curriculum Explorer presentation:** the admin UI presents the hierarchy as
Board → Class (gradeConfig) → Stream (only when configured/curricula define one) → Subject
→ Chapter → Topic. The subject tree node is the pair **(curriculumId, subjectId)** —
curricula stay the normalized mapping records (year/version preserved) and are not flattened
into subjects. `createChapter`/`updateChapter` and the chapter import row accept an
optional `subjectId`, validated server-side against the curriculum (`subjectId` ∪
`subjectIds[]`); omitted ⇒ legacy derivation. Legacy chapters with `subjectId: null` under
multi-subject curricula are surfaced as unassigned (assignable in the explorer), never
shown under every subject. Topics remain leaves; per-topic outline lines use the existing
`objectivesEn/Hi` fields (no subtopic collection). Explorer reorder persists via trusted
`updateChapter`/`updateTopic` number swaps. The explorer (`/[locale]/admin/curriculum-explorer`)
is the primary academic workspace; Boards remains separate; legacy academic pages stay
reachable by URL. Contributor access is unchanged (no `admin.access`; structure writes
require `content.write` server-side).

## 2. Collections

| Collection | Purpose | Client access |
| ---------- | ------- | ------------- |
| `chapters`, `topics` | Structure (existing) | Rules: public-published read / admin claim; writes via callables only |
| `contributorApplications` | Applications lifecycle | Default deny; callables only |
| `contributorProfiles/{uid}` | Approved scopes + contributor status | Default deny; callables only |
| `contentRevisions/{revisionId}` | One doc per revision of a content item | Default deny; callables only |
| `assets/{assetId}` | File metadata + verification state | Default deny; callables only |
| `questionKeys/{revisionId}` | Answer keys/model answers | Default deny (existing rule posture) |
| `publishedContent/{contentId}` | Public-safe projection of the live published revision | Default deny for now; Phase 6 student APIs will expose via callables |
| `importJobs/{jobId}` | Import runs + per-row results | Default deny |
| `notifications/{id}` | In-app notifications (existing collection) | Default deny; callable list/mark-read |
| `auditLogs` | Existing audit trail | Callable-only (existing) |

Storage paths: `pending/{uid}/{assetId}/{sanitizedName}` for all CMS uploads. Bytes are verified
(magic bytes + size + declared MIME) at finalize time; unverified files can never be referenced
by a submittable revision. No public buckets, no permanent download-token URLs for private files;
preview reads go through Storage rules (owner / staff claims).

## 3. Contributor model (new role, ADR-035)

- New role `contributor` (not `admin.access`): `users.role=contributor`, `accountKind=contributor`,
  custom claim `role=contributor` set only by the super-admin approval callable.
- Approval converts **only unprovisioned** verified accounts (mirrors bootstrap safeguards):
  existing student/parent/staff accounts are refused with a conflict — use a separate account.
- Scopes live in `contributorProfiles/{uid}.scopes[]`:
  `{ boardId, grade|null, subjectId|null, curriculumId|null }` (`grade` here = class number).
  Every content create/submit checks the target curriculum against scopes server-side.
- Suspension = `users.accountStatus=suspended` (+ profile status): every callable rechecks
  active status per request, so stale tokens lose mutation access immediately. Content remains.

## 4. Content & versioning (5G core, built early)

- Identity: `contentId` (stable, slug-based, unique per creator+type+slug via transaction);
  each revision is a new doc `{contentId}-r{n}` with `revisionNumber`, `supersedesRevisionId`.
- Only `draft` and `changes_requested` revisions are editable, and only by their contributor
  (or editor/super-admin for structure-adjacent fixes — never silently: submitted/approved/
  published revisions are immutable).
- Workflow (`cms/workflow.ts`, pure + unit-tested):
  `draft → submitted → under_review → approved → published`; `under_review → changes_requested`
  (→ new draft revision → resubmit), `under_review → rejected`; `published → unpublished`
  (super-admin, reason required); any non-published → `archived` (owner/staff).
  Review decisions reference the exact revision; publish verifies approved + parents active +
  verified assets + license declaration — stale approvals cannot publish changed content.
- Only active verified Super Admin accounts qualify for [audited self-review](CMS_CONTENT_LIFECYCLE.md).
- Publishing writes `publishedContent/{contentId}` projection transactionally with the revision
  status flip; unpublishing deletes the projection (revision retained for history).

## 5. Permissions summary

See `docs/CMS_PERMISSION_MATRIX.md` (generated from the same matrix the code enforces):
super-admin (all incl. publish + contributor approval), admin (existing read-only content),
editor (`content.write`, no publish), reviewer (review queue, no direct edits/publish),
contributor (scoped create/edit-own/submit), student/parent (no CMS access).

## 6. Rich text & files safety

Lessons store validated structured blocks (`heading|paragraph|list|quote|code|math|table` —
plain-text payloads validated by Zod; rendering escapes everything, links restricted to
http(s) targets in a links block field — no raw HTML/scripts possible by construction).
Files: PDF/PNG/JPEG/WebP (+MP4/WebM video) with size ceilings (10/5/25 MiB dev defaults),
magic-byte verification at finalize; malware scanning is **not** claimed (production blocker
documented). External video: YouTube URL parsing only (watch/youtu.be/shorts/live), ID
normalized/validated, no fetching, no embeds/autoplay.

## 7. Import

CSV (browser-parsed, bounded) + validated JSON; XLSX intentionally unsupported (no safe parser
dependency present). Dry-run → preview with per-row errors → confirm writes drafts in bounded
batches with an `importJobs` record; idempotency keys per row-batch; failed-row CSV download is
formula-injection-safe (leading `= + - @` escaped). Content imports start as drafts and never
bypass scope/review/publish checks; structure imports (chapters/topics) require `content.write`.
Phase 5J.2: structure dry-runs also validate parent existence, subject membership and duplicate
codes (zero writes); the Curriculum Explorer adds paste-bulk entry and a structured
chapter/topic CSV flow (template → preview → dry-run → confirm) on top of the same job.

## 8. Indexes added

`contentRevisions`: (type,status,updatedAt), (contributorUid,status,updatedAt),
(curriculumId,status); `contributorApplications`: (status,createdAt);
`publishedContent`: (type,curriculumId); `importJobs`: (createdByUid,createdAt);
`notifications`: (uid,createdAt). Existing chapter/topic/question indexes retained.
