# Phase 4B.4 Report — Academic Onboarding and Personalization

**Date:** 2026-12-11
**Status:** Complete (emulator-only). Phase 4B.5 not started; nothing deployed.

## 1. Executive summary

Implemented secure academic onboarding for provisioned adult learners and authorized
guardian-managed synthetic learner profiles: server callables for reading state, saving
resumable progress, idempotent completion and preference updates; a localized multi-step
wizard at `/[locale]/onboarding`; curriculum-availability honesty (MVP content = CBSE
6–8 Maths/Science EN/HI only); and theme resolution from the saved grade using the existing
four themes. Competitive programs remain documented future scope (shown coming-soon only).

## 2. Implementation

- **Backend** (`functions/src/modules/accounts/onboarding.ts` + pure
  `academic-config.ts`): `getOnboardingState`, `saveOnboardingProgress`,
  `completeOnboarding` (idempotent), `updateAcademicPreferences`. Every call rechecks
  authenticated + verified email + provisioned active account; guardians additionally need
  an active link and granted, unexpired consent at call time. Strict allowlists reject
  invalid boards/grades/streams/languages, privilege fields (roles/XP/coins/consent/
  entitlements) and arbitrary profile IDs. Server timestamps + derived academic year.
- **Schema:** existing `studentProfiles` extended with `learningProgram`, `boardId`,
  `grade`, `streamId`, `interfaceLanguage`, `preferredContentLanguages`,
  `learningPreferences`, `academicYear`, `onboarding{status,schemaVersion,currentStep,
startedAt,completedAt,updatedAt}`. Auth UID stays separate from guardian-managed IDs.
- **UI:** `/onboarding` wizard (pathway → board/class → stream 11–12 → languages →
  preferences → review), progress indicator, back/next, per-step server saves, learner
  selector for guardians, blocked states for missing provisioning/verification/consent,
  completion summary with resolved theme + preview link. EN/HI parity; no overflow at 320px.
- **Curriculum config:** `src/config/onboarding.ts` (mirrored in Functions, parity-tested):
  boards, streams, languages, preference IDs, `isCurriculumContentAvailable` (CBSE 6–8 only).

## 3. Validation results (2026-12-11)

| Check                                          | Result                                                                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                 | Passed                                                                                                          |
| `npm run typecheck`                            | Passed (root + Functions)                                                                                       |
| `npm run test`                                 | Passed — 88 tests (83 prior + 5 onboarding config/validation)                                                   |
| `npm run test:firebase:run`                    | Passed — 68 tests (60 prior + 8 onboarding integration)                                                         |
| `npm run build`                                | Passed                                                                                                          |
| Browser drive (`scripts/onboarding-check.mjs`) | **4/4** — adult Class 11+Science → Future Achievers; guardian Class 2 → Little Explorers; EN/HI @320 overflow 0 |
| Screenshots                                    | `docs/screenshots/phase4b4/` (4 images)                                                                         |

Integration coverage: save/resume, idempotent completion, preference update, invalid
board/grade/stream/language rejection, privilege-injection rejection, unauthenticated/
unprovisioned rejection, cross-profile denial, pending/declined/withdrawn/expired consent
denial including mid-flow withdrawal, cloud-mode refusal (backend emulator guard).

## 4. Limitations and owner decisions

- Emulator-only by backend guard; cloud onboarding/deployment still needs owner approval
  (providers, rules/functions deployment, ADC, App Check).
- Saved preferences do not yet deliver lessons (content phases later); non-MVP
  board/grade combinations are honestly labelled preview/coming-later.
- React Bits and Motion are deferred to the later UI-refinement phase (recorded here and in
  `ACADEMIC_ONBOARDING.md`); no new UI frameworks were introduced.
- Phase 4B.5 (protected student dashboard using the saved profile + resolved theme) is next
  and requires its own approval.
