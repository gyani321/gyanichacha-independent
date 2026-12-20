# Phase 8.3 · Local verification matrix

**2026-12-19 to 2026-12-20 · Isolated demo environment.** The table records
the integrated run and focused follow-up checks. A PASS applies to the named checks and data.
Live acceptance remains separate.

## Evidence and commands

| Result | Scope | Evidence |
| --- | --- | --- |
| PASS | Strict app and Functions TypeScript, ESLint and 232 unit tests in 24 files | Local `.tmp83-type6.log` for Functions and `.tmp83-{type,lint,unit}7.log` for the pre-polish client, including English/Hindi control parity |
| PASS | Local hosted build, Functions compile and 203/203 static pages | Initial `.tmp83-build-1797738082143.log`, final one-worker build `.tmp83-build-1797757158381.log` |
| PASS | Focused ESLint, browser script syntax and bilingual editorial label parity after visual corrections | `.tmp83-polish.log`, `.tmp83-polish-parity.log`. One selected test passed, 13 intentionally skipped. |
| PASS | Authenticated workflow, 278 HTTP requests with expected successes and denials | [API workflow](../scripts/phase83-check.mjs), `.tmp83-focused-1797737189960.log` |
| PASS | Real Chrome with synthetic administrators, contributor and learner, desktop and mobile | [Browser workflow](../scripts/phase83-browser.mjs), `.tmp83-browser-1797738173478.log`, captures 01–19 plus original assessment report and resolution |
| PASS | Focused Chrome rerun after corrections | `.tmp83-author-1797758253419.log` exited 0. All assessment issue labels fit at the captured width. History showed r1 as Earlier release and r2 as Published. The moderator previewed the reported r1 and resolved the report. Refreshed captures 20–21 only. |
| PASS | Existing CMS, membership, entitlements, isolated billing and refund probes | [7.3](../scripts/phase73-check.mjs), [8.1](../scripts/phase81-check.mjs), [8.2](../scripts/phase82-check.mjs) in `.tmp83-regression-1797737574987.log` |
| PASS | 20/20 Firebase regressions in five files | Same regression log. Nine assessment, five learning, four hosted deny-all, one award and one staging route test. Expected Firestore permission denials were asserted. |

Local log names identify ignored evidence. Keep logs private, as emulator
output may contain sign-in links. All screenshots use disposable examples.
To reproduce from the repository root with Node 24, local dependencies,
Chrome, the Firebase CLI dependencies and a compatible JDK available, run
these commands sequentially. Skip unchanged successful checks on resume.

```sh
npm run typecheck
npm run lint
npm test -- --maxWorkers=1 --no-file-parallelism
node scripts/check-test-ports.mjs
node scripts/phase83-verify.mjs build
node scripts/phase83-verify.mjs focused
node scripts/phase83-verify.mjs regression
node scripts/check-test-ports.mjs
```

[The runner](../scripts/phase83-verify.mjs) sets the demo project and
emulator flags during build and execution. Keep that build separate from a
hosted release. The [local harness](../scripts/phase83-local.mjs) starts
Next on loopback port 3001, checks health and runs each suite in turn.
Auth 9099 and Firestore 8080 use disposable `demo-gyanichacha` fixtures.
Hub 4400 and Firestore websocket 9150 must also be free. JVM heap is
limited to 320 MB with two active processors. Vitest uses one worker
without file parallelism. There is no Functions warm-up, Storage emulator,
persistent data import or export. Waits at minute boundaries respect the
application rate limit.

Chrome blocks non-loopback requests. The local driver forwards SDK calls to
the real Next backend with the caller's emulator token. It uses a local
test context with CSP bypass for the transport adapter. This verifies the
application flows, without exercising hosted CSP, public networking or a
deployed Functions service. Two deliberate request interruptions check
unsaved text retention and a lost response after a real write. Use
`workflow`, `lesson`, `author` or `browser` instead of `focused` to isolate
an invalidated group. Let the runner stop its own Next process and Firebase
CLI at exit. Never kill unrelated listeners or overwrite emulator exports.

For the two visual corrections, the follow-up runs only the affected checks.
After a successful demo build, use this PowerShell sequence to preserve captures 01–19.

```powershell
node_modules\.bin\eslint.cmd src/components/learning/assessment-taker.tsx src/components/cms/assessment-library.tsx scripts/phase83-browser.mjs
node_modules\.bin\vitest.cmd run tests/config/cms-workflow.test.ts -t "English and Hindi editorial" --maxWorkers=1 --no-file-parallelism
$env:PHASE83_CAPTURE_ASSESSMENTS_ONLY="true"
node scripts/phase83-verify.mjs author
```

## Owner acceptance scenarios

| # | Scenario | Result | Observation | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Super Admin direct publish | PASS | Created a lesson, confirmed publication and read it as an eligible learner. | API, Chrome 01 |
| 2 | Scoped contributor | PASS | Granted access, created and published an owned lesson under the assigned class and subject. | API, Chrome 15 |
| 3 | Missing or revoked grant | PASS | Initial publish and subsequent update denied. Draft editing remained available. | API, Chrome 10, 15 |
| 4 | Cross-scope denial | PASS | Changed the assignment and verified both publication and detail access were denied. | API |
| 5 | Student denial | PASS | Create, publish, grant and author detail denied. No Edit control in the student view. | API, Chrome |
| 6 | Submitted work | PASS | The legacy submission stayed private until an explicit publish action. Submission metadata survived. | API |
| 7 | Under-review work | PASS | Directly published under-review content. Optional Start review displayed decisions. Pending edits could not be overwritten by a stale review. | API, Chrome 16–17 |
| 8 | Edit a draft | PASS | Saved incomplete material, then filled it in under the existing draft ID. | API |
| 9 | Finish a partial lesson | PASS | Reopened the original paragraph, added a worked example and completed a practice exercise. | Chrome 02–06 |
| 10 | Stable resource identity | PASS | Content ID and URL stayed stable. Publication advanced the revision ID. | API, Chrome |
| 11 | Private save | PASS | The original projection and text remained unchanged during partial editing and autosave. | API, Chrome 03–04 |
| 12 | Refresh and sign-in | PASS | Reloaded, signed out and signed back in. The saved draft remained available. | Chrome 04–05 |
| 13 | Continue Editing | PASS | Reopened the right draft with both paragraphs intact. | Chrome 05 |
| 14 | Publish Update | PASS | Delivered the new blocks to the student after confirmation, including four reloads. | API, Chrome 06 |
| 15 | Student isolation | PASS | Private detail denied. The student saw neither the private paragraph nor author controls. | API, Chrome |
| 16 | Discard | PASS | Discarded a private successor and read the same published revision afterward. | API |
| 17 | Unpublish and Edit | PASS | Confirmation and reason removed the live projection and opened the existing material. Student delivery returned 404. | API, Chrome 08 |
| 18 | Republish | PASS | Corrected the unpublished content, republished it and read it under the same ID. | API, Chrome |
| 19 | Archive and restore | PASS | Archived, restored into a draft, edited and published it. Checked assessment restoration too. | API |
| 20 | History | PASS | Read history and compared the old immutable content before and after the replacement. | API, Chrome 07 |
| 21 | Historical restore | PASS | Created new editable work from an earlier publication without changing current delivery. | API |
| 22 | Concurrent work | PASS | Two writes opened against the same version could not both overwrite it. A stale fork and assessment save were also rejected. | API |
| 23 | Retry identity | PASS | Replayed request and mutation IDs. After a successful write with a lost reply, retry produced one publication. | API, Chrome |
| 24 | Interrupted save | PASS | Interrupted an update before sending it. Both paragraphs survived and a retry worked. Cancel warned before discarding edits. | Chrome 03 |
| 25 | All seven question types | PASS | Edited and published single and multiple MCQ, true/false, numerical, fill-in, short and long answers. Reopened a boolean key and changed it. | API, Chrome 18 |
| 26 | Pinned question and timer | PASS | Resumed the old attempt with the original question, marks and expiry. New starts required the new published assessment. | API |
| 27 | Historical results | PASS | Old result stayed at 2 with the original result visibility. New version graded the corrected answer at 5. | API |
| 28 | Key integrity | PASS | Rejected an incomplete key. Private keys matched question revisions, set marks totaled 4, and published projections and student questions omitted the key. | API, Firebase |
| 29 | Reward integrity | PASS | Recompletion and a second correct answer after a revision change left one XP and one coin award per checked identity. | API |
| 30 | Premium preservation | PASS | Entitlement denial survived replacement. The published policy remained premium. | API, membership probe |
| 31 | Student reports | PASS | Reported a delivered resource and items from a real local attempt. Rejected an inaccessible premium resource and a mismatched version. | API, Chrome 09, 20–21 |
| 32 | Report limits | PASS | Duplicate denied with 409. Accepted five distinct reports. Further submission denied with 429. | API |
| 33 | Administrative edits | PASS | The original contributor remained the owner. The editor was the Super Admin. | API |
| 34 | Emergency removal | PASS | A reasoned Super Admin unpublish removed availability immediately. | API |
| 35 | Moderation hold | PASS | Contributor publication and self-release denied. Only an administrative release enabled a subsequent publish. Checked assessment holds too. | API |
| 36 | Reporter privacy | PASS | Student and contributor listing denied. Even the moderation response omitted the private reporter UID. | API |
| 37 | Auditing | PASS | Checked author and editor, direct method, revision, time, removal reason, moderator and four decision paths. | API, Chrome 11 |
| 38 | Unauthorized modifications | PASS | Cross-owner edits, grant changes and restoration denied. | API |
| 39 | Assessment and gamification | PASS | Objective and subjective grading, timer, reward redemption, award deduplication, leaderboard privacy and legacy learning delivery. | Firebase and 7.3 probe |
| 40 | Membership and billing | PASS | Membership policy and reward gates plus isolated billing and reconciliation checks. No real payments. | 8.1 and 8.2 probes |
| 41 | Authentication and staging | PASS | Verified role and suspension denials, route staging membership, compiled handler inventory and hosted deny-all rules locally. | API, Firebase |
| 42 | English and Hindi UI | PASS | Chrome desktop 1360 × 950 and Hindi mobile 390 × 844. Checked document overflow on each capture and opened the mobile editor. | Chrome 01–21 |
| 43 | Hosted production build | PASS | Functions compiled and Next generated 203/203 pages using one worker. Local demo environment only. | Build |

Additional checks covered text notes and resources, tables and links,
required assets, a single cursor for mixed resource types, changes-requested
and approved records, contributor assessment drafts, archive and restore,
explicit hold release and a question withdrawal blocking new starts.

## Browser evidence

| # | Capture |
| --- | --- |
| 1 | [Preview and direct publication](screenshots/phase-08-3/01-direct-publish.png) |
| 2 | [Existing published lesson](screenshots/phase-08-3/02-edit-published.png) |
| 3 | [Partial addition in the editor](screenshots/phase-08-3/03-save-incomplete-update.png) |
| 4 | [Published with private changes](screenshots/phase-08-3/04-private-draft.png) |
| 5 | [Continue Editing after sign-in](screenshots/phase-08-3/05-continue-editing.png) |
| 6 | [Preview and Publish Update](screenshots/phase-08-3/06-publish-update.png) |
| 7 | [Revision and moderation history](screenshots/phase-08-3/07-revision-history.png) |
| 8 | [Unpublish and Edit](screenshots/phase-08-3/08-unpublish-and-edit.png) |
| 9 | [Student report on a lesson](screenshots/phase-08-3/09-student-report.png) |
| 10 | [Contributor publishing permission](screenshots/phase-08-3/10-contributor-permission.png) |
| 11 | [Content Moderation and reports](screenshots/phase-08-3/11-content-moderation.png) |
| 12 | [English desktop Studio](screenshots/phase-08-3/12-studio-desktop.png) |
| 13 | [Hindi mobile Studio](screenshots/phase-08-3/13-studio-hi-mobile.png) |
| 14 | [Hindi mobile editor](screenshots/phase-08-3/14-editor-hi-mobile.png) |
| 15 | [Contributor Studio publication](screenshots/phase-08-3/15-contributor-studio.png) |
| 16 | [Decisions after Start review](screenshots/phase-08-3/16-optional-review.png) |
| 17 | [Direct recovery from legacy review](screenshots/phase-08-3/17-legacy-recovery.png) |
| 18 | [Question preview and publishing](screenshots/phase-08-3/18-question-publish.png) |
| 19 | [Assessment publication](screenshots/phase-08-3/19-assessment-publish.png) |
| 20 | [Student report during an assessment](screenshots/phase-08-3/20-assessment-report.png) |
| 21 | [Reported release and current assessment](screenshots/phase-08-3/21-reported-version.png) |

## Failures, blockers and exclusions

| Result | Observation | Disposition |
| --- | --- | --- |
| FAIL | Early type and lint errors, plus a stale handler inventory test at 224/225 | Corrected declarations, effects and registration test. Subsequent static and unit runs passed. |
| BLOCKED | Initial sandbox PostCSS worker could not connect to local loopback, including the cached retry | Preserved the old cache locally, refreshed the build and ran with approved loopback access. Build passed. |
| FAIL | First workflow hit HTTP 429 on request 181 | Paced test groups at the server window boundary. The 278-request run passed with the real limiter enabled. |
| FAIL | Two early browser selectors missed a collapsed field and matched the preview textarea | Corrected the driver. The complete authenticated lesson flow subsequently passed. |
| FAIL | React #418 on a restored student session at the learning route | Moved the auth provider inside the hydrating boundary. Delayed navigation plus four reloads passed without a page error. |
| NOT TESTED | Hosted deployment, live legacy records, production data, live indexes or quota, hosted CSP, real email and public network | Owner-only checks in the [phase report](PHASE_08_3_REPORT.md). |
| NOT TESTED | Real Storage uploads, a live gateway, paid services, AI retrieval, exhaustive browsers and the full unrelated Firebase suite | Outside the approved focused local run. File validation and existing access boundaries were checked locally. |

The [running verification log](TEST_PROGRESS.md) preserves intermediate
findings and reruns. No automatic publication or live migration ran.
