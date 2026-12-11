# Phase 4B.5 Report — Protected Personalized Dashboards

**Date:** 2026-12-11
**Status:** Complete (emulator-only). Phase 4B.6 / Phase 5 not started; nothing deployed.

## 1. Executive summary

Converted the dashboard previews' themes into authenticated, personalized dashboards backed
by a single server-authorized callable. Adults see their own onboarding profile; guardians
see only learners with active links and granted, unexpired consent, rechecked on every load.
No fake metrics, lessons, scores or rankings are presented. Public previews are unchanged.

## 2. Implementation

- **Backend:** `getPersonalizedDashboard` (`functions/src/modules/accounts/dashboard.ts`)
  returns discriminated statuses (unverified / not-provisioned / blocked / forbidden /
  learner-required / consent-required / onboarding-incomplete / ok) with only render-needed
  fields. Server grade→theme mirror and curriculum availability in `academic-config.ts`
  (parity-tested against the client resolver/config).
- **Routes:** `/[locale]/dashboard` (with `?learnerId=` for guardians), `/[locale]/profile`
  (academic settings via existing `updateAcademicPreferences`, major-change confirmation,
  theme follows saved grade), existing `/parent` extended with per-learner dashboard links.
- **UI:** theme-correct personalized sections reusing existing components/tokens/mascot —
  greeting + academic summary, curriculum subjects with honest availability, stored
  XP/coins/level (zero-state), progress/achievement empty states. Learner switching clears
  prior state; focus refetch + cancellation guard against stale/racing data; withdrawal
  mid-session blocks on next refetch and drops displayed learner data.

## 3. Validation results (2026-12-11)

| Check                                         | Result                                                                                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                | Passed (0 problems)                                                                                                                                  |
| `npm run typecheck`                           | Passed (root + Functions)                                                                                                                            |
| `npm run test`                                | Passed — 89 tests (88 prior + 1 server theme/availability parity)                                                                                    |
| `npm run test:firebase:run`                   | Passed — 74 tests (68 prior + 6 dashboard integration)                                                                                               |
| `npm run build`                               | Passed (after clearing a full-disk `.next` cache; see KNOWN_ISSUES)                                                                                  |
| Browser drive (`scripts/dashboard-check.mjs`) | **14/14** — grades 2/5/8/11 themes live, profile grade change 8→4 re-themes dashboard, guardian dashboard + withdrawal-on-refetch, mobile overflow 0 |
| Screenshots                                   | `docs/screenshots/phase4b5/` (grade2/5/8/11, guardian mobile, profile-changed, after-withdrawal)                                                     |

## 4. Limitations and owner decisions for Phase 4B.6

- No content delivery, assessments, XP awarding, leaderboards or payments yet — dashboards
  are honest shells over real profile/economy fields (zeroed until activity exists).
- Revocation is detection-on-refetch only: previously viewed/copied data cannot be recalled;
  production needs token revocation, cache purging and deletion/retention design.
- Cloud deployment (providers, rules/functions, ADC, App Check, Blaze) remains unapproved;
  all dashboard operations refuse outside the emulator by backend guard.
- React Bits/Motion remain deferred to the later UI-refinement phase.
