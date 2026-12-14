# Phase 5 Complete Report — Multi-User Educational CMS (5C–5I, v0.12.0)

**Date:** 2026-12-12 · **Milestone:** GyaniChacha **v0.12.0** (uncommitted on `d09a7a4` + sprint diff)
**Mode:** Emulator-only development (`demo-gyanichacha`). No cloud deploy/billing/changes.
All content operations below are performed **through the website** — no Firebase Console or
direct database edits are required for ordinary operations (exception: initial super-admin
bootstrap CLI, pre-existing).

## 1. Executive summary

Phase 5 is complete: an authorized multi-user CMS where contributors apply through the website,
super-admins approve them with curriculum scopes, and videos/notes/lessons/resources/questions/
question sets flow through draft → submit → review → approve → publish with immutable,
versioned revisions, answer-key separation, verified file uploads, bulk import, in-app
notifications, and full audit trails. Existing student/parent/admin/curriculum features are
unchanged and regression-green.

## 2. Completed subphases

| Phase | Module | Status |
| ----- | ------ | ------ |
| 5C | Chapters & topics (callables + admin UI, cascade selectors) | **Implemented + Verified** |
| 5D | Video management (MP4/WebM upload pipeline + validated YouTube links, libraries) | **Implemented + Verified** |
| 5E | Notes/lessons/resources (structured lesson blocks, PDF/image pipeline) | **Implemented + Verified** |
| 5F | Question bank (7 types, protected answer keys, duplicate detection) + question sets | **Implemented + Verified** |
| 5G | Review/approval/publishing lifecycle, versioning, published projection, emergency unpublish | **Implemented + Verified** |
| 5H | Bulk import (CSV/JSON, templates, dry-run, idempotent confirm, failure report) | **Implemented + Verified** |
| 5I | Contributor management, CMS dashboards/nav groups, upload architecture, security, final integration | **Implemented + Verified** |

Architecture (unified, built foundation-first): `docs/CMS_ARCHITECTURE.md`; per-module docs:
`CHAPTER_TOPIC_ARCHITECTURE`, `CONTRIBUTOR_ARCHITECTURE`, `CONTENT_UPLOAD_ARCHITECTURE`,
`VIDEO_MANAGEMENT`, `NOTES_MANAGEMENT`, `QUESTION_BANK_ARCHITECTURE`, `CONTENT_REVIEW_WORKFLOW`,
`CONTENT_PUBLISHING_ARCHITECTURE`, `BULK_IMPORT_GUIDE`, `CMS_PERMISSION_MATRIX`,
`CMS_SECURITY_REVIEW`, and the three user guides (Contributor/Admin/Reviewer).

## 3. Architecture decisions

- **Contributor = dedicated non-admin role** with server-enforced scopes (ADR-035); approval
  converts only unprovisioned verified accounts (no student/parent/staff overwrites).
- **One identity, many immutable revisions** (`contentId` + `revisionId -r{n}`); corrections are
  new revisions; published projection is a separate deny-by-default collection.
- **Answer keys separated** into `questionKeys` (deny-all rules; callable-gated visibility).
- **Files:** intent → resumable upload to scoped `pending/{uid}/` Storage paths → finalize with
  real metadata + magic-byte verification. No base64-in-Firestore, no public buckets.
- **Callable-only privileges preserved** (ADR-034): rules unchanged in posture; new collections
  explicit-deny; Storage rules gained only the scoped pending-upload policy.
- **Rich text = structured plain-data blocks** (no HTML surface); **external video = ID-only**
  (no embeds/fetching). XLSX import intentionally unsupported (no safe parser in repo).

## 4. Academic hierarchy & collections

Board → Class (GradeConfig) → Stream → Subject → Curriculum → Chapter → Topic → Content.
New collections: `contributorApplications`, `contributorProfiles`, `contentRevisions`,
`questionKeys` (existing rule), `assets`, `publishedContent`, `importJobs`, `notifications`
(existing, now CMS-written). Indexes added for contentRevisions/contributorApplications/
publishedContent/importJobs/notifications (21 total).

## 5. New callable functions (38; 83 exports total)

Chapters/topics (10) · Contributors (7) · Assets (3) · Content revisions (6) ·
Review/publishing (8) · Import (1) · Notifications (2) · CMS overview (1).
Full inventory with auth/permissions: `docs/CLOUD_FUNCTIONS_INVENTORY.md` (addendum) and code in
`functions/src/modules/cms/`.

## 6. New website routes

Admin: `chapters`, `topics`, `videos`, `notes`, `questions`, `question-sets`, `review`,
`publishing`, `import`, `contributors` (grouped sidebar by permission).
Contributor: `/contributor` + `videos|notes|questions|submissions|profile`, guarded to approved
contributors. Public/auth: `/become-a-contributor`, `/contributor/application`.

## 7. Permissions

See `docs/CMS_PERMISSION_MATRIX.md`. Headlines: `content.publish` (super-admin only, new);
contributors scoped + own-content only; self-review impossible for every role (tested);
suspension enforced per-request server-side.

## 8. Workflows

- **Contributor:** apply → pending → super-admin approves with scopes → studio → draft →
  submit → review feedback → corrected revision → resubmit.
- **Review:** queue → start (assigned) → approve / request-changes / reject (comment required
  by policy for changes/reject in UI practice; stored on revision + notified).
- **Publishing:** approved queue → confirm → projection written + previous revision superseded;
  unpublish with reason removes projection immediately (emergency moderation).
- **Import:** template → upload → dry-run preview → confirm (idempotent) → per-row results →
  failed-row CSV (injection-safe). All imported content starts as draft.

## 9. Storage security

Scoped pending paths, author-claim writes with per-type ceilings in rules, owner/staff reads,
server finalize with magic bytes. Malware scanning remains a documented production blocker —
unverified files can never be referenced or published.

## 10. Test results (exact, this sprint)

- Lint ✓ (clean, 0 warnings) · Typecheck (root + Functions) ✓ · Production build ✓ (149 pages)
- Unit: **142/142** (14 files; +12 workflow/validate, +2 resolver contributor cases)
- Firebase integration: **104/104 in one full run** (94 pre-existing + 10 new CMS tests:
  application lifecycle/scope conflicts, chapter/topic guards, external-video + scope denials,
  real PDF upload + magic-byte finalize, answer-key separation + duplicate + cross-contributor
  denial, submit→review→approve→publish→unpublish + self-review denial, suspension, import
  dry-run/idempotency). CMS file alone also passed 10/10 in isolation first.
  Final closure re-run (2026-12-12): **104/104, 704s** — first attempt crashed during warm-up
  with the recurring environment `0xC0000409` (see §14); immediate retry passed cleanly.
- Browser: CMS drive **13/13** (`scripts/cms-check.mjs`, final run) — see §11; prior drives
  (auth 15/15, onboarding 4/4, dashboard 14/14, parent 9/9, admin 8/8, curriculum 7/7,
  overflow 84/84) remain the regression baseline from 5B.1E (not re-run this sprint except
  CMS drive).

## 11. Browser results

**CMS drive: 13/13 PASS** (final run, exit 0) — register→verify→apply→approve(scope)→studio→
chapter (admin UI)→external-video draft+submit→PDF upload note→review queue→start review→
approve→publish (confirm dialog accepted)→`publishedContent` projection verified in Firestore→
student blocked from studio. All content operations through the website UI; only staff seeding
and the approval callable were driven via Admin SDK/REST (documented in the script).

Closure fixes made to the **drive script only** (no product-code changes; server behavior was
correct in each case, reproduced via direct callable calls before fixing):
- Approval scope subject must match the seeded curriculum's `subjectIds`
  (`cbse-mathematics`, not `mathematics` — integration tests use their own fixture curricula).
- Seeded CBSE curricula had been lost from the persistent DB across a server restart;
  restored with the idempotent `npm run firebase:seed`.
- Reviewer flow must click **Start review** (assignment) before Approve — enforced server-side.
- Publish button is gated by `window.confirm`; Playwright auto-dismisses dialogs, so the
  drive now accepts the dialog.
- Per-run unique content titles (slug-based `contentId` collisions across runs).
**NOT TESTED:** editor/reviewer standalone login drives (covered by integration permission
tests + reviewer actions inside the CMS drive), interactive Ctrl+C export, XLSX import
(intentionally unsupported), cloud anything.

## 12. Existing-feature regression

Full 104-test suite includes all pre-Phase-5 auth/provisioning/onboarding/dashboard/admin/
curriculum/rules tests — all green, proving no regressions. UI nav changes are additive
(grouped sidebar; same destinations).

## 13. Owner testing instructions

```bash
npm run firebase:emulators   # terminal 1 (persistent; imports last export)
npm run dev:local            # terminal 2 → http://localhost:3001
npm run firebase:seed        # optional: synthetic CBSE 6–8 demo curriculum (idempotent)
```

1. Sign in as your seeded super-admin (`admin@example.test` is role `admin` — bootstrap a
   separate verified identity for super-admin per `docs/ADMIN_SETUP.md` if needed).
2. Admin → Chapters: create “Rational Numbers” under CBSE Class 8 Mathematics; add topics.
3. Register a fresh adult account → `/become-a-contributor` → apply.
4. Admin → Contributors: approve with scope board `cbse`, grade 8, subjectId
   `cbse-mathematics` (must match the curriculum's `subjectIds` in the seeded data).
5. Log in as contributor → `/contributor/videos`: save an external-YouTube draft, submit.
6. `/contributor/notes`: upload a small PDF (verified), save, submit. Add a question.
7. Reviewer account → `/admin/review`: preview, request changes or approve.
8. Super-admin → `/admin/publishing`: publish; verify row appears; unpublish with a reason.
9. Admin → Import: download template, dry-run a CSV, confirm, inspect results.
10. `npm run firebase:backup` → stop emulators with Ctrl+C → restart → content persists.

Demo content created by the automated drive (stamped synthetic users + chapter/video/note)
also lives in the persistent emulator data as a worked example.

## 14. Remaining issues

- Firestore Emulator / Node crash (exit 0xC0000409 = 3221226505): observed mid-drive once in
  the sprint and again in the first final-closure Firebase-suite attempt (died during warm-up;
  immediate retry passed 104/104). Also seen once as a drive-Node libuv assertion. Export/data
  verified intact each time. Unresolved environment issue; not claimed fixed.
- Interactive Ctrl+C export-on-exit unverified in automation (manual backup fallback works).
- First-hit callable cold-start latency (8–17s) — mitigated in tests (warmer) and login
  (bounded resolver); dev UX still slow on first hits.
- Malware scanning, App Check enforcement, cloud accounts-domain gate split, and all
  5B.1F deploy steps remain production blockers (readiness docs stand).

## 15. Cloud deployment blockers

Unchanged from 5B.1F plus CMS-specific: accounts-domain gate split must cover the new CMS
callables (they requireAdmin/assertSynthetic gates today); region move to asia-south1 for the
now-83 functions; Storage bucket provisioning + scanning decision before file-backed publishing.

## 16. Recommended Git commit message

```
feat: complete Phase 5 CMS — chapters/topics, contributors, videos, notes, questions, review/publishing, import (v0.12.0)
```

## 17. Readiness for Phase 6

**Ready to propose.** Student-facing learning delivery can now build on `publishedContent`
projection + rules/callable read paths; answer-key protection and draft privacy are in place.
Phase 6 (student learning access/quiz engine) not started, per owner instruction.
