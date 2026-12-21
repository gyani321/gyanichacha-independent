# Known Issues and Limitations

Phase 12 · Android debug packaging verified. Device acceptance, optional license review and any future production signing remain outstanding. Monitor the Flutter KGP migration warnings for Firebase Auth and Core. iOS needs an Apple builder. Native authentication, lifecycle, file export and playback require device acceptance. See [gates](MOBILE_RELEASE_CHECKLIST.md).

## Phase 11 · Production readiness

No live acceptance, trusted edge limits, managed recovery or production identity verification. Privacy fulfillment is manual. Seven provisional CLI 16 advisories were superseded by 13 moderate development findings on Java-compatible CLI 15. See [audit](PRODUCTION_SECURITY_AUDIT.md) for the scoped tar override. Layout shift on younger themes, writer load variability, incomplete PDF accessibility, sampled engagement and inline CSP remain open. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

Older undated activity and missing historical topic projections cannot be reconstructed. Bounded windows can omit older rows. Administrative learning metrics use a labeled sample. Downloaded PDFs are image-based. Live guardian verification, delivery, unattended scheduling and production index readiness remain unverified. See [limits](PHASE_10_REPORT.md).

## Phase 9.1 · Curriculum tutor

The isolated mock selects passages and study prompts. It cannot verify facts or reliably detect all unsafe inputs. Discovery is bounded, requires a subject, chapter and topic, and excludes videos and attachments. Older chat content can become inaccessible after publication changes. Idle records are pruned lazily. No hosted AI or child access. See [future gates](AI_PROVIDER_INTEGRATION_GUIDE.md).

## Phase 8.3 · Local results and release limits

- The pre-change queue hid approval controls after Start review until a preview was reopened. Optional decisions and authorized direct publication now work on isolated fixtures. The owner still needs to inspect the four reported live records. See the [diagnosis and live checks](PHASE_08_3_REPORT.md).
- Saving a draft protects material after a successful server response. Unsaved text after a network error stays in the open tab. Offline persistence and automatic conflict merging are unavailable. Autosave is opt-in on material forms. Questions, sets and assessment definitions use explicit saves.
- Changing or withdrawing a referenced question pauses new delivery of the affected assessment until a valid assessment revision is published. Active attempts retain original inputs. Treat a prior backend that ignores holds or snapshots as incompatible after new writes.
- The assessment category now fits in the full-width report form at the tested desktop size. Reports retain the delivered revision. History preserves the publication details of older releases even when their badge indicates that they are no longer current.
- Browser coverage uses synthetic Chrome sessions with a loopback transport bridge. Hosted CSP, live data, indexes, load, quotas and Storage uploads remain unverified. Catalogue and reference queries are bounded. Use Load more where offered. No live gateway, AI retrieval, paid service or production rollout was exercised.

## Phase 8.2 · Local payment infrastructure

No real provider, auto-debit, hosted webhook, background reconciliation, private billing export or tax invoice exists. Mock checkout expiry and reconciliation are demand-driven. Views are bounded. Prepaid renewal refund semantics are provisional. See [remaining decisions](BILLING_CONFIGURATION_REQUIREMENTS.md).

## Phase 8.1 · Membership and entitlements

Owner live acceptance is pending. No paid activation, private premium video hosting or scheduled lifecycle processing exists. The membership and admin lists have [read limits](MEMBERSHIP_ARCHITECTURE.md) and can omit items in larger catalogues. Review scale and pagination before expansion. Locked attempts retain their original deadlines. Public video IDs may be shared once viewed. The local browser test bridges emulator calls to Next, so hosted CSP, deployment and production indexes remain untested.

## Phase 7.3 · staging follow-up

Live CBSE configuration has not been inspected or modified. Confirm missing versus inactive rows in [class setup](ACADEMIC_ONBOARDING.md). The original hosted generic save failure was not reproduced on clean local data. Firestore emulator tests do not verify production index availability. A successful local retry cannot establish the cause of a past hosted failure. See [report](PHASE_07_3_REPORT.md). Batch order is local authoring order. Use a question set to persist order. Save before navigating away.


## Phase 7.2 · 2026-12-18

The supplied concept artwork has no separate redistribution licence or trademark clearance on file. No dedicated public terms, privacy or help-centre routes exist. Access remains limited to authorized staging participants. See the [verification report](PHASE_07_2_REPORT.md).

## Phase 7 · 2026-12-18

The Functions emulator can exhaust Windows memory on this workstation. Use isolated demo data and one test worker. Set FIREBASE_SKIP_WARMUP=true for a single-process host. The production CSP excludes emulator connections. See [verification limits](PHASE_07_REPORT.md). Phase 7.1 removed academic scope overrides and name fallbacks. Hosted verification remains local. The learner-state scan is bounded to 200 candidates and adult declarations do not establish age. See [test matrix](PHASE_07_TEST_MATRIX.md).

This file records real limitations. It is not a wish list. Resolved items should be removed or marked
resolved with a date.

## Active limitations

### 1. Project resides inside the home-folder Git repository — Medium

`C:\Users\MAYUR` is a Git repository, and the project is nested inside it. The project now has its own
repository, but the parent repository may report the project directory as an untracked nested
repository or `embedded git repository` warning if someone stages it from the home folder.

**Mitigation:** Run all project Git commands inside the project directory. Do not add project files to
the home repository. No remote or push has been configured.

### 2. ESLint 10 peer-dependency warnings — Low

`create-next-app` installed ESLint 10, while some plugins inside `eslint-config-next` declare peer
support up to ESLint 9. `npm install` prints peer warnings, but `npm run lint` passes with the current
rule set.

**Risk:** A future plugin upgrade may introduce incompatibility or changed behaviour.

**Mitigation:** Keep `eslint-config-next` aligned with Next.js. Re-test lint after upgrades. Pin to
ESLint 9 only if a concrete failure appears.

### 3. Tailwind CSS pinned below the latest patch — Informational

The Next.js scaffold pinned `tailwindcss` and `@tailwindcss/turbopack` at `4.3.3`; the registry
currently offers newer patch versions. The pinned pair is mutually compatible and the build passes.

**Mitigation:** Upgrade both packages together after checking release notes. Do not mix loader and
runtime versions.

### 4. Next.js Cache Components and partial prefetching are enabled — Informational

The scaffold enabled `cacheComponents` and `partialPrefetching`. They changed prerender behaviour
(for example, rejecting `new Date()`), and future Next.js releases may adjust these APIs.

**Mitigation:** Follow the bundled Next.js 16 docs and the framework's upgrade reminders. Run the
production build after adding any time-, request- or cache-dependent code.

### 5. Live project exists but nothing is deployed to it — Expected/Medium

Updated 2026-12-11 (Phase 4B.1): the owner's live Spark project `gyanichacha-913e9` exists with
a default Firestore database, and cloud-dev mode can initialize Auth/Firestore against it. No
rules/indexes/functions/hosting have been deployed, no Blaze billing is enabled, and cloud reads
correctly return permission-denied until rules are deployed. The schema in
[`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md) remains a proposed design; rules/indexes are
emulator-tested only.

**Impact:** The app has no persistent cloud data path yet. Emulator data now persists across
graceful restarts in `D:\GyaniChacha\emulator-data` (Phase 5B.1B), but an abrupt shutdown can lose
changes since the last export, and no production security posture has been verified.

**Mitigation:** Keep development emulator-first by default. Before production, review and deploy
rules/indexes with explicit owner approval, re-run tests against a staging project and review
query plans. See `docs/PHASE_04B1_REPORT.md`.

### 6. Documentation statements about future systems — Expected

Architecture, API, security and database documents describe proposed systems. They are not evidence
that an integration exists. See [PROGRESS.md](PROGRESS.md) for implemented work.

### 7. Internationalization is interface-only — Expected

`next-intl`, dictionaries (`messages/en.json`, `messages/hi.json`) and locale routing are installed
and the UI is fully available in English and Hindi. Hindi **lesson content** is not implemented;
content language remains a later-phase concern.

### 8. Brand identity is provisional — Expected

Phase 3 implemented a provisional palette, typography, logo, mascot and component set (original SVG
icons; no shadcn/ui, Lucide or Framer Motion). Final owner approval of brand values is still pending.

### 22. `test:firebase` needs free emulator ports — Low

`npm run test:firebase` uses `emulators:exec`, which cannot start while an emulator set is already
running (e.g. the persistent suite on 4000/4400/5001/8080/9099/9199). Since Phase 5B.1B the command
preflights the ports with `scripts/check-test-ports.mjs`, prints the occupied ports and PIDs, and
refuses with the instruction to stop the persistent suite first. It never imports or exports
persistent data. After stopping the persistent suite, re-run `npm run test:firebase`; the isolated
suite (and all 94 tests) then run in memory.

### 23. Dev-mode screenshots may show the Next.js dev indicator — Informational

Phase 3 screenshots in `docs/screenshots/phase3/` were captured against the dev server; some may
include the floating “Compiling” dev badge. They are review aids only, not marketing assets. The
Phase 3.1 set in `docs/screenshots/phase3-refined/` was captured from the production build and
has no dev badge.

### 9. No PWA/offline support — Expected

There is no service worker, offline cache, install prompt or sync strategy. Do not advertise offline
learning.

### 10. No E2E, component or accessibility automation — Expected

Vitest unit tests and Firebase emulator rules/function tests exist. Phase 3.1 added
`playwright-core` scripts for layout-overflow checks and screenshots only (`test:overflow`,
`screenshots`). Full Playwright E2E journeys, Testing Library component tests and axe
accessibility automation are still planned for later phases.

### 11. No CI or remote repository — Expected

Validation is manual. There is no GitHub remote, pull-request pipeline or deployment workflow. Do not
push or deploy without approval.

### 12. Copyright year is a manual constant — Low

`APP_COPYRIGHT_YEAR` is fixed at 2026 because reading the clock during prerender is unstable under
Cache Components.

**Mitigation:** Update the constant when the year changes, or move to a build-time injection strategy
with tests.

### 13. Domain types require a code change for new languages/boards — Low

`LanguageCode` and `BoardId` are compile-time unions. Adding a language or board requires updating the
union and its configuration array. This is intentional type safety, but it is not a zero-code
operation.

### 14. Content availability is not dynamic — Expected

Board/language `isEnabled` flags are static configuration. There is no CMS or remote feature flag yet.

### 15. Legal and privacy review is incomplete — Launch blocker

Parental consent, data retention, DPDP obligations, AI processing, payments and grievance handling
require qualified legal review before public launch. See
[`SECURITY.md`](SECURITY.md#18-unresolved-legal-and-privacy-questions).

### 16. No dependency/secret scanning pipeline — Medium

`npm install` reported zero vulnerabilities on 2026-12-10, but there is no automated audit, secret scan
or dependency update process.

### 17. Windows-first local workflow — Low

Scripts use `&&` in npm scripts, which works through npm's Windows command shell. Cross-platform CI
behaviour has not been tested.

### 18. Provisional favicon and social assets — Low

Phase 3 added generated brand icons (`public/assets/brand/`, `src/app/icon.svg`) and an OG cover.
They are provisional and should be replaced if the owner approves different artwork.

### 19. No error monitoring or analytics — Expected

There is no Sentry, analytics or performance monitoring. Adding them requires a child-data privacy
review.

### 20. No production content or assessment data — Expected

There are no production videos, notes, questions, quizzes, badges, rewards or leaderboard records.
The emulator seed contains synthetic development-only samples that are not curriculum-verified. They
must never be imported into a production project or presented as real learning material.

### 21. Emulator reset does not delete Storage objects — Low/Informational

`firebase:reset` clears seeded Firestore collections and demo Auth users but leaves Cloud Storage
objects in the emulator. Uploads are currently denied, so this only affects test fixtures created with
rules disabled.

**Mitigation:** Clear Storage through the Emulator UI or add a separate guarded Storage-cleanup step
before an upload flow exists.

### 22. Parent/teacher private Storage access is not implemented — Medium

Storage rules cannot read Firestore, so they cannot verify a parent link or teacher assignment. Only
the owning student and admins can read private student files through the current rules. Linked parents
and assigned teachers require short-lived server-generated signed URLs, which are not built.

**Mitigation:** Add a server-authorized signed-URL flow in a later phase and test revocation and
relationship checks there.

### 23. App Check is configured but not enforced — Medium

The App Check foundation is optional and disabled in emulator mode. No provider is registered and no
callable or data access enforces attestation.

**Impact:** A legitimate authenticated client can still script requests. App Check is a defence-in-depth
control, not a replacement for authorization.

**Mitigation:** Register the production provider, monitor before enforcing, and keep server-side
validation and rate limiting.

### 24. Rules and indexes are not deployed — Medium

`firestore.rules`, `storage.rules` and `firestore.indexes.json` are emulator-validated only. There is
no staging or production deployment, and composite indexes have not been checked against live query
plans.

**Mitigation:** Deploy to a staging project with owner approval, re-run emulator and staging tests, and
review index usage before production.

### 25. No upload validation or malware scanning — Medium

Client uploads are denied in Phase 2. There is no quarantine path, content-type/size limit or malware
scan because no upload flow exists. This becomes a launch blocker when student or editorial uploads
are enabled.

### 26. Future Firebase CLI requires Java 25 — Low

`firebase-tools` 15.39.0 warns that version 16 will require Java 25 or newer. Java 22 currently starts
all emulators used by this project.

**Mitigation:** Upgrade the JDK before adopting the next Firebase CLI major version.

### 27. Browser overflow/screenshot scripts are not part of `validate` — Low

`npm run test:overflow` and `npm run screenshots` need a running server (any `BASE_URL`, default
`http://localhost:3001`) and a local Chrome/Edge/Chromium (`PLAYWRIGHT_CHROMIUM_PATH` override,
otherwise the standard Windows Chrome path). They are deliberately excluded from
`npm run validate` so CI-less validation stays browser-free; run them against a production build
(`next start -p 3002`) before each release review. On 2026-12-11 all 84 checks passed.

### 28. No Admin SDK credentials for the live project — Expected/Medium

Firebase CLI login does not provide Admin SDK credentials. No ADC service account or secret-manager
credential is configured for `gyanichacha-913e9`, so server/Admin paths remain emulator-only.
Future requirement (separate owner-approved step): Application Default Credentials or a managed
secret store. Never request or commit a service-account private key in the repo.

### 29. Cloud Storage/Functions and Analytics deferred on Spark — Expected

In cloud-dev mode Storage/Functions accessors throw a clear deferred error and Analytics is never
initialized (measurementId preserved only). Features needing live Storage/Functions (Blaze) or any
analytics collection must wait for their approved phases plus a privacy review.

### 30. Client-side auth restrictions are not launch controls — Medium

Phase 4B.2 blocks cloud credential operations in the app and gates registration/Google behind
an adult test-account declaration. Neither stops direct Firebase Auth API sign-ups if
email/Google providers are enabled on the live project, and the declaration is not proof of
age. Before any public sign-up: review provider settings, enforce App Check, add server-side
provisioning/rate limiting, and complete the consent design (Phase 4B.3). See
`docs/AUTHENTICATION.md` §3/§7. No cloud providers were enabled by 4B.2.

**Updated Phase 5J.5:** the declaration is now a single signup checkbox recorded
server-side (`adultConfirmed`/`eligibility` on the users document) and required for new
provisioning, but it remains a self-declaration — it does not stop direct Auth API
sign-ups (such identities sit unprovisioned/awaiting-approval until staging membership +
trusted provisioning, which is the correct fail-closed posture). Auto-provisioning is
intent-gated client-side only for triggering; the server still enforces verified email,
backend gate, idempotency and type-lock. See `docs/SIMPLIFIED_AUTH_ARCHITECTURE.md`.

### 30c. Student learning bounds and emulator-only file playback — Expected (Phase 6)

Learning reads are bounded scans (curricula ≤51 by board, chapters/topics ≤201
per parent, published ≤501 per curriculum, progress/bookmarks ≤501) with
explicit `truncated` flags instead of silent drops; very large catalogues
need indexed queries at deploy time. Uploaded videos/files only play in the
emulator (15-minute signed URLs after eligibility checks); on Spark they
render an honest unavailable state — never fabricated links. YouTube embeds
do not report playback position, so watch progress is explicit-button
completion only (upload-video checkpoints record position, not verified
watching). Study time is client-heartbeated (visible+focused only, server
capped) and labelled approximate. See `docs/LEARNING_PROGRESS_MODEL.md`.

### 30d. CMS browser drive studio step times out on cold functions loads — Low (pre-existing)

`scripts/cms-check.mjs` passed contributor registration and Super-Admin
approval in Phase 6 regression, then timed out waiting for the contributor
videos page "New content" button while the functions emulator repeatedly
failed first-hit loads (`Failed to load function`, known cold-load pattern).
The underlying callables pass integration tests; recorded in
`docs/PHASE_06_TEST_MATRIX.md`. Re-run warm or pre-warm callables before
treating it as a product regression.

### 30a. Onboarding catalogue is a bounded scan; empty catalogue falls back to legacy lists — Expected (Phase 5J.5)

`getOnboardingCatalogue` reads boards (≤50), gradeConfigs (≤100) and streams (≤50) with
hard caps. Beyond those bounds, or before any catalogue rows exist, behaviour degrades
honestly (empty state in the wizard; legacy config lists only when the catalogue is
completely empty). Boards without gradeConfigs offer no classes. Indexed queries replace
the scans at deploy time.

### 30b. Parent self-service signup deferred; existing parent accounts retained — Expected (Phase 5J.5)

Ordinary registration no longer offers a parent path and the account panel has no parent
button. Existing parent accounts keep `/parent` routing and the full consent machinery;
the emulator synthetic fixture still works via trusted callables. New parent onboarding
waits for real guardian verification (launch blocker, unchanged) — see
`docs/FUTURE_PARENT_EMAIL_REPORTING.md` for the assessed email-reporting direction.

### 31. Emulator-only profiles and synthetic consent — Expected (updated Phase 4B.3)

Provisioning now creates `users`, guardian-managed `studentProfiles`, `parentLinks` and
`consents` records **in the emulator only**, via backend-guarded callables. Real guardian
verification, production provisioning deployment, session revocation on withdrawal,
cached-data purging and deletion/retention workflows are not implemented. The synthetic
verification fixture must never be deployed or represented as legal consent (see
`docs/PARENTAL_CONSENT.md`). The `/parent` page is a foundation, not the academic dashboard.

### 32. Onboarding preferences do not deliver content yet — Expected (Phase 4B.4)

Saved board/grade/stream/language preferences are stored and resolved to themes, but no
lessons/content are served from them yet (content phases later; protected dashboard is
Phase 4B.5). Non-MVP board/grade combinations are labelled preview/coming-later in the UI
and must stay that way until content exists.

### 33. Dashboard revocation is detection-on-refetch only — Medium

Phase 4B.5 rechecks consent on dashboard load/focus/switch and drops displayed learner data
when access is lost, but data already viewed or copied cannot be recalled, and there is no
token revocation or cross-device cache purge yet. Production requires session revocation,
cache-purge and retention design (see `docs/DASHBOARD_ARCHITECTURE.md` §2). Do not claim
complete revocation guarantees.

### 34. Local disk pressure broke builds once (2026-12-11) — Low/Operational

The workstation C: drive reached ~0.3 GB free during Phase 4B.5 validation (ENOSPC in build
export and a Turbopack cache failure after deleting `.next` under a running dev server).
Clearing regenerable caches/logs restored builds. Keep an eye on disk headroom for emulator

- build work; never delete `.next` while `next dev` is running.

### 35. Dev-tree dependency advisories via firebase-tools — Low

`npm audit` (full) reports 14 findings (13 moderate, 1 high), all transitive through the
dev-only `firebase-tools` dependency (`uuid`, `gaxios`, `tar`, `glob`,
`@opentelemetry/core`); the only offered remediation is a breaking downgrade
(`npm audit fix --force`, deliberately not applied). Production audits are clean
(root `--omit=dev`: 0; Functions: 0). Revisit when firebase-tools ships patched
transitives. Registration also inherently reveals existing emails
(`email-already-in-use`); login/reset remain anti-enumeration (KNOWN_ISSUES #30 covers the
related client-gating limitation).

### 36. Admin foundation is read-only and emulator-only — Expected (Phase 5A)

Admin callables refuse outside the demo emulator by backend guard; there is no production
admin provisioning path yet (ADC + deployment approvals pending), no role-editing/deletion/
impersonation endpoints (deliberately omitted), and curriculum admin modules are
coming-soon placeholders. The bootstrap script promotes only explicitly designated,
already-verified synthetic emulator identities and refuses live projects.

### 37. Curriculum admin records are drafts until a publishing workflow exists — Expected (Phase 5B)

Boards/subjects/curricula created in admin start as private drafts and never reach
students; onboarding/dashboards still read static config. Chapter/topic/resource
management and any publishing workflow are later subphases. Search filters apply within
the fetched page (bounded), documented in `CURRICULUM_ARCHITECTURE.md`.

### 38. Emulator integration tests can exceed per-test timeouts on this workstation — Low/Operational (observed Phase 5B.1B)

The `test:firebase` suite is slow on this machine: individual tests routinely take 10–60s and a
full run takes ~10 minutes. On 2026-12-12 the latest full run finished **92/94 passed, 2 timeout
failures, 0 assertion failures** (180s curriculum archive test; 30s onboarding consent test).
Targeted reruns on fresh isolated suites: `curriculum.integration.test.ts` **10/10 passed**;
`onboarding.integration.test.ts` **7/8 passed** (the consent test exceeded the default 30s timeout
although every callable call completed; the same test passed at 27.9s inside the combined run).
Intermittent `functions:` "Failed to load function" cold-start errors also appear under load.

**Impact:** A single full-suite run cannot currently be reported as 94/94. Phase 5B.1B changed no
`functions/` or `tests/` code, so this is pre-existing timing sensitivity, not a regression from the
persistence work.

**Mitigation:** Run targeted files when diagnosing; consider raising specific per-test timeouts or
warming Functions before the suite in a later approved test-hardening pass. Until a clean 94/94 run
is observed, report emulator results with exact pass/fail counts.

**Update 2026-12-12 (Phase 5B.1E):** Root cause measured — first-hit callable cold starts of
8–17s per function plus intermittent `Failed to load function`. Hardening shipped
(global-setup warmer for all 44 callables, shared bounded-retry helper, measured per-test
timeouts). The full suite then passed **94/94 twice consecutively** (351s, 490s). The item stays
open as an environment trait (cold-start latency still affects first-hit dev UX; login navigation
is bounded to 4s with an `/account` fallback), but test outcomes are now reproducible. See
`docs/PHASE_05B1E_REPORT.md`.

**Update 2026-12-12 (Phase 5 closure):** Recurring hard crash `0xC0000409` (3221226505) seen
again — once in a drive Node process (libuv assertion) and once killing the first closure
`test:firebase` attempt during global warm-up (0 assertions ran). Immediate retry passed
**104/104 (704s)**. Export/data verified intact after each crash. Tracked as BUG-20; root cause
still unresolved (memory-pressure-related on this 8GB workstation is suspected, not proven).

### 39. Remote Firestore rules/collections not inspectable via CLI — Medium (Phase 5J)

Verified 2026-12-13: CLI confirms the default database and that remote indexes are empty, and a
bounded unauthenticated read is `permission-denied`, but there is no `firestore:rules:list` command
and no Admin credentials are configured, so the exact remote ruleset and existing collections are
unknown until the owner inspects the Console (or ADC is approved). Reviewed local rules must not be
deployed until the remote diff is shown and approved; never switch remote rules to test mode.

### 40. Cloud Spark has Auth identities without provisioned accounts — Expected (Phase 5J)

On Spark there are no deployed Functions, so verified cloud users park at the restricted account
hub (`awaiting-backend-provisioning`). They are not GyaniChacha accounts, have no roles, and cannot
reach onboarding/dashboards/admin/CMS. This is intentional fail-closed behaviour until the approved
Blaze deployment; the manual Task-13 battery (real emails/Google/reset) still needs owner Console
provider setup + manual execution — no accounts or emails were created by Phase 5J automation.

### 41. asia-south1 is a Tier-2 Functions pricing region — Low (Phase 5J)

Functions are prepared for asia-south1 (Gen2, co-located with Firestore Mumbai). Tier-2 unit prices
are higher than us-central1 (Tier 1), so the no-cost quota (valued at Tier-1 rates) exhausts sooner;
controlled staging volume keeps this negligible, and one constant (`FUNCTIONS_REGION` +
`setGlobalOptions`) reverts it if cost ever dominates latency.

### 42. Windows `0xC0000409` crash remains unresolved — Operational (see #38 update)

Still recurring (BUG-20). Preserve logs; retries have passed. No new occurrence was attributed to
Phase 5J code changes; any recurrence during 5J validation is recorded in `PHASE_05J_REPORT.md`.

### 43. ADC not configured on this workstation — Medium (Phase 5J.1)

`gcloud auth login` exists but application-default credentials do not (`NO_ADC_FOUND`), so the
Spark Next backend cannot yet reach real Firestore and cloud collections/rules cannot be inspected
with Admin SDK. Owner must run `gcloud auth application-default login` (see
`docs/CLOUD_ADMIN_SDK_SETUP.md`); until then cloud writes/manual journeys are pending owner
verification, and only the emulator-backed route probe is locally verified.

### 44. Next backend loads compiled Functions lib by absolute path — Low (Phase 5J.1)

`src/server/backend-handlers.ts` resolves `functions/lib/index.js` from `process.cwd()` (bundler
chunk-relative requires fail). The server must be launched from the project root (dev-mode/npm do)
and Functions must be rebuilt after handler changes (`npm run functions:build`; dev:cloud builds
automatically). A stale lib would serve stale handlers silently — rebuild in the same workflow.

## Findings tracker — Phase 5B.1B (2026-12-12)

Approved scope was limited to F-02, F-06 and F-07 from `docs/SYSTEM_AUDIT.md`. Everything else in
that register remains open.

| Finding                                                             | Status                   | Evidence                                                                                                                                                |
| ------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-02 — emulator state/stdin identity loss                           | **Resolved**             | Persistent launcher, validated import/export, snapshots, quarantine; restart drill preserved UID/role/claim/`users` doc and a Firestore record          |
| F-06 — bootstrap conflates missing user with unreachable emulators  | **Resolved**             | `admin:doctor` plus bootstrap preflight/classification; emulator-down run says "unavailable … not a missing-user error" (exit 1)                        |
| F-07 — `firebase:emulators` did not build Functions                 | **Resolved**             | Launcher runs `functions:build` before start; verified in every drill start                                                                             |
| F-03 — role-blind post-login routing, no admin entry point          | **Resolved (5B.1C)**     | Centralized resolver (`resolve-home.ts` + `home-service.ts`); login/register route by authoritative role/onboarding; account page is the role-aware hub |
| F-04 — editor/reviewer land on unauthorized admin pages             | **Resolved (5B.1C)**     | Permission-filtered nav + shell redirect `/admin` → `/admin/boards` when overview is not permitted                                                      |
| F-05 — unauthenticated admin visits go to `/login`; denied dead-end | **Resolved (5B.1C)**     | Redirect to `/admin/login`; denied/unavailable panels offer Retry, Open account, Sign out                                                               |
| F-10 — staff sent into consent/onboarding loops                     | **Resolved (5B.1C)**     | Staff detected in onboarding/profile with admin messaging; dashboard splits forbidden/consent-required/blocked-account                                  |
| F-13 — rules only recognize legacy dmin claim                       | **Documented (ADR-034)** | Callable-only privilege model retained; rules unchanged by decision                                                                                     |
| F-01/F-08/F-09/F-11/F-12/F-14/F-15                                  | **Resolved (5B.1D)**     | Refetch loop, parent/verify/admin error+retry states, EN/HI copy, navigation accessibility, version 0.11.0 — see PHASE_05B1D_REPORT.md                  |

F-15 was present in the audit register outside the 5B.1B scope and was resolved in the approved
combined sprint's Phase 5B.1D (see `docs/PHASE_05B1D_REPORT.md`).

### 45. Curriculum Explorer structured import is CSV-only — Expected (Phase 5J.2)

No safe XLSX parser dependency exists in the repo, so the explorer's structured import accepts
CSV (≤512 KB, browser-parsed) plus paste entry. XLSX support needs a reviewed parser
dependency decision first. Question-bank bulk import is unaffected.

### 46. Explorer chapter/topic deep links cannot reconstruct ancestors — Low (Phase 5J.2)

`?node=chapter:<id>` / `topic:<id>` keys do not encode board/class/subject ancestors, so after a
refresh the tree may not auto-expand to the selected chapter/topic (its data reads still load).
Board/class/stream/subject selection (including the Boards `?board=` deep link) restores exactly.

### 47. Explorer list scans are bounded at 500 documents per collection — Expected (Phase 5J.3 update)

Phase 5J.3 handlers fetch equality-filtered sets (bounded 500) and paginate in memory;
explorer loaders drain cursor pages. Collections beyond 500 matching documents would be
truncated by the server scan (admin scale today is far below this). Explorer reorder is a
neighbour number-swap via trusted updates — a mid-swap failure can transiently duplicate a
display number until retried. Tree search covers loaded nodes only (labelled in the UI).

## Resolved during Phase 5J.3

- **Newly created cloud records invisible in the explorer** — root cause verified
  read-only on live Spark: records were persisted (`cbse_g1`, `mp-state-board_g6/g4`),
  but branch reads used `where + orderBy(different field)` queries requiring composite
  indexes that are not deployed on Spark (`FAILED_PRECONDITION`); the emulator never
  enforces this and the 5J.2 loader swallowed the error. Fixed in code with
  equality-only queries + bounded in-memory sort + cursor pagination (no deploy needed);
  explorer now shows per-branch errors with Retry. Also fixed in passing: callable
  transport `undefined`→`null` cursor serialization (nullable schemas + client omission)
  and a restored-expansion load race. See `docs/PHASE_05J3_REPORT.md`.

## Resolved during Phase 5J.2

- **Incorrect environment indicators in cloud mode** — the admin badge and overview notice were
  hardcoded emulator copy. They now derive from verified runtime mode/transport
  (`getEnvironmentBadgeKind`): emulator → `Dev · Emulator`, Spark cloud →
  `Cloud Dev · Firebase Spark`, verified Blaze transport → `Cloud · Firebase Functions`.
  `dev:cloud` also now binds exclusively to `127.0.0.1` (verified by TCP listener + GET 200).
  See `docs/PHASE_05J2_REPORT.md`.

## Resolved during Phase 6.3B

- **Platform-wide visual inconsistency (AI-template look)** — public/auth/student/contributor surfaces used heterogeneous card/pill patterns and oversized radii. Consolidated onto the 6.3A design system: aligned global tokens, `.platform-shell` compact scope, compact auth/student/contributor shells. Presentation only; no functional changes. See `docs/PHASE_06_3B_REPORT.md`.

## Resolved during Phase 5J.1

- **Windows `npm run dev:cloud` startup blocker** — `spawnSync npm.cmd EINVAL` when spawning the
  npm batch file without a shell. Fixed in `scripts/dev-mode.mjs` by invoking
  `cmd.exe /d /s /c "npm run functions:build"` on win32 (mandatory fresh build preserved; errors now
  expose code/exit/message). Other scripts audited: `admin-check`/`curriculum-check` already use
  `shell: win32`; emulator launcher uses node binaries + shell-for-npm. Verified: cloud startup +
  health 200 with no emulator listeners. See `docs/PHASE_05J1_REPORT.md` §4.

## Resolved during Phase 5B

- **F-02 / F-06 / F-07 (5B.1B)** — persistent emulator storage, admin doctor/bootstrap diagnostics
  and Functions build-before-start. Verified by a full restart drill on 2026-12-12; see
  `docs/PHASE_05B1B_REPORT.md`.

- **Curriculum writes** — permission-scoped, transactional CRUD-lite with duplicate/
  dependency guards proven by integration + browser tests; seeded records untouched.

## Resolved during Phase 5A

- **Admin bootstrap** — CLI promotion verified incl. idempotent re-run and live-project
  refusal (exit 1); browser drive 8/8 under the 4B.6 CSP.

## Resolved during Phase 4B.6

- **Security headers** — CSP/nosniff/referrer/frame/permissions headers added (HSTS prod);
  Google-sign-in allowances verified in-browser.
- **Client self-create** — `users`/`studentProfiles` create rules removed; server
  provisioning is the only creation path (regression-tested).

## Resolved during Phase 4B.5

- **Protected dashboards** — adult + guardian themes proven live in browser drive (14/14)
  incl. withdrawal-on-refetch blocking; integration tests cover all consent denials.

## Resolved during Phase 4B.4

- **Academic onboarding** — adult + guardian-managed flows proven in integration tests and
  browser drive, incl. consent denial (pending/declined/withdrawn/expired) mid-flow.

## Resolved during Phase 4B.2

- **Authentication flows** — register/login/Google/verify/reset/logout proven against the Auth
  Emulator (browser drive 15/15 + 7 integration tests); EN/HI parity enforced by tests.

## Resolved during Phase 4B.1

- **Cloud config retrieval** — Web config fetched read-only via CLI; default Firestore database
  verified present. No resources created.
- **Browser env inlining** — Dynamic `process.env[key]` reads emptied the client config under
  Turbopack in cloud-dev mode; static-access env record fixes it (verified by live probe).

## Resolved during Phase 3.1

- **Mobile horizontal overflow** — Header lockup at 320px, EN desktop header at 1024px, Class 1
  star row (622px min-content) and Class 6 sidebar nav (~518px min-content) caused
  `scrollWidth > clientWidth`. Fixed by wrapping, `min-w-0`/`minmax(0, …)` tracks, compact
  small-screen logo and an `xl` header breakpoint — no page-level `overflow-x: hidden` added.
- **Collapsed chart bars (Classes 1 and 10)** — Percentage bar heights against an auto-height
  parent resolved to ~0. `LearningActivityChart` now uses a definite-height flex track.

## Resolved during Phase 1

- **`new Date()` prerender failure** — Replaced with `APP_COPYRIGHT_YEAR` after the production build
  failed under Cache Components.
- **Learning-stages type error** — Theme IDs now import from `@/types` instead of `@/themes`.
- **Vitest CommonJS config warning** — Renamed `vitest.config.ts` to `vitest.config.mts`.
- **`@types/node` peer conflict** — Upgraded to `^24` to match the Node 24 runtime and Vitest 5.
