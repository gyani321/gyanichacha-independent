# Academic Onboarding and Personalization (Phase 4B.4)

## Phase 7.3 · board setup and dry run

The onboarding catalogue pages through boards, gradeConfigs and streams in batches of 100. A collection reaching 2,000 records fails explicitly. A class is eligible from its board and numeric grade record, independently of subjects, curricula, published lessons and assessments. Inactive, disabled and archived records are excluded, including explicit false activity flags. A configured stream list requires one of those choices. Retain the actual configured streams for Classes 11 and 12. An empty learning screen is valid after onboarding. The legacy fallback is for an empty catalogue only.

### Owner-controlled setup

1. Open Curriculum → Manage classes at /en/admin/classes or /hi/admin/classes. Enter the exact board ID in the filter. Review the read-only missing and inactive lists. Confirm which grades the board offers, check the board itself is active and inspect existing stream IDs. Stop on duplicate board/grade pairs. An archived class needs restoration, not a second ID.
2. For the six-class CBSE list reported by the owner, the **conditional dry run** is six proposed additions (2, 3, 4, 5, 9, 10), six retained (1, 6, 7, 8, 11, 12), zero changes to existing rows, streams, subjects, curricula or lessons. This assumes no inactive or hidden entries. Compare the actual preview first. No cloud scan or write was performed.
3. Only after owner approval, add each genuinely missing class on the same board, check its order and select applicable streams, then confirm. Use Edit for stream corrections and Restore for authorized archived rows. Resolve deliberately disabled entries with the owner before changing their status. Never overwrite the catalogue from the partial reference manifest.
4. Refresh after each operation. Both cbse_6 and cbse_g6 resolve by board and grade. Creation checks for an existing pair in the transaction. On a repeat, skip all existing pairs. Recheck the class list and senior selections with an authorized staging account. A complete applicable board should show all 12 and no proposed additions.

## Historical Phase 4B.4 implementation

The following describes the earlier implementation. The Phase 7.3 catalogue and owner setup above supersede its static availability and environment assumptions.


**Status:** Implemented emulator-first (2026-12-11). Server-authorized onboarding for
independent adult learners and authorized guardian-managed synthetic learner profiles.
The final protected student dashboard is Phase 4B.5 (not started).

## 1. Profile schema (existing collections extended)

`studentProfiles/{profileId}` gains onboarding/academic fields (server-written only):

| Field                                           | Values / notes                                                                                                                     |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `learningProgram`                               | `school` (only implemented pathway)                                                                                                |
| `boardId`                                       | Configured board IDs (CBSE, ICSE, Maharashtra, MP) — preference, not content promise                                               |
| `grade`                                         | Integer 1–12                                                                                                                       |
| `streamId`                                      | `science`/`commerce`/`humanities`/`vocational`; required 11–12, rejected ≤10                                                       |
| `interfaceLanguage`                             | `en` \| `hi` (separate from content language)                                                                                      |
| `preferredContentLanguages` / `contentLanguage` | Non-empty subset of `en`,`hi`; first entry is primary                                                                              |
| `learningPreferences`                           | Predefined IDs only (practice-questions, video-lessons, reading-notes, quizzes, revision-plans)                                    |
| `academicYear`                                  | Server-derived (Apr–Mar), never client-supplied                                                                                    |
| `onboarding`                                    | `{status: not_started/in_progress/complete, schemaVersion: 1, currentStep, startedAt, completedAt, updatedAt}` (server timestamps) |

Adult profiles are created by the callable with zeroed economy fields and a generated
`anonymousName`. Guardian-managed profiles keep their independent IDs from Phase 4B.3.
Roles, XP/coins, consent, entitlements and audit records are never client-editable through
these APIs; competitive-exam programs stay independent of grade/board (future scope).

## 2. Backend operations (`functions/src/modules/accounts/onboarding.ts`)

All callables are backend-guarded to the emulator in this phase and recheck authorization
on every call (authenticated + verified email + provisioned active account):

- `getOnboardingState({learnerId?})` — own profile (adult) or linked learner (parent).
- `saveOnboardingProgress({learnerId?, step, draft})` — strict draft validation; creates the
  adult profile skeleton or updates the guardian-managed profile; resumable.
- `completeOnboarding({learnerId?, profile})` — full validation incl. stream rules;
  **idempotent** (re-completion returns `alreadyCompleted` without changes).
- `updateAcademicPreferences({learnerId?, ...})` — post-completion updates of the same
  validated academic allowlist; completion timestamp preserved.

Guardian operations require, at call time: parent role + active link + granted, unexpired
consent + active profile. Arbitrary IDs, invalid boards/grades/streams/languages,
privilege-injection fields (strict schemas) and stale consent are rejected server-side.
Grade-based theme choice never influences eligibility.

## 3. Interface

`/[locale]/onboarding` (auth group): pathway (school; JEE/NEET/foundation/dropper shown as
coming-soon only) → board+class → stream (11–12 only) → languages → preferences → review,
with progress indicator, back/next, per-step server saves (resumable), and a completion
summary showing the resolved theme (`getThemeIdForGrade`, existing four themes) with a link
to the public preview. Guardians pick among their managed learners; learners without valid
consent are shown but cannot be onboarded. No free-text sensitive data, DOB or documents
are collected; interface and content languages are selected independently.

Curriculum honesty: only CBSE Classes 6–8 (Mathematics/Science, EN/HI) is first-release
content (`src/config/onboarding.ts` `isCurriculumContentAvailable`); other selections save
as preferences with a clear “content coming in later releases” note.

## 4. Routing states

Unauthenticated → `/login`; unverified → verify prompt; unprovisioned → account setup prompt;
parent with no learners → parent dashboard; pending/declined/withdrawn/expired consent →
blocked panel (server rechecks on every save, including mid-flow withdrawal); incomplete →
wizard resumes from saved draft; complete → summary + theme preview. Guards are UX only.

## 5. Testing evidence (2026-12-11)

- Unit (88): config parity client↔Functions, stream/grade/language validation, theme mapping
  for all 12 grades, state-machine/guard tests.
- Firebase integration (68 total; 8 new onboarding): adult save/resume/complete/idempotent,
  preference updates, invalid board/grade/stream/language + privilege injection rejection,
  unauthenticated/unprovisioned rejection, cross-profile denial, pending/declined/withdrawn/
  expired consent denial incl. mid-flow withdrawal.
- Browser drive (`scripts/onboarding-check.mjs`, 4/4): adult Class 11 + Science → Future
  Achievers; guardian-managed Class 2 → Little Explorers; EN/HI @320 overflow 0.
- Screenshots: `docs/screenshots/phase4b4/`.

## 6. Limitations / next

- Emulator-only (backend guard); cloud onboarding stays unavailable until owner-approved
  deployment. No academic content delivery yet — saved preferences only.
- React Bits and Motion remain deferred to the later UI-refinement phase (not used here).
- Phase 4B.5 (protected student dashboard) is the next step and is not started.
