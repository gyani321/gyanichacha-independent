# Protected Personalized Dashboard Architecture (Phase 4B.5)

**Status:** Implemented emulator-first (2026-12-11). Authenticated, personalized dashboards
driven only by authorized server data. Public previews remain separate demonstrations.

## 1. Routes

| Route                              | Purpose                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `/[locale]/dashboard`              | Personalized dashboard for the signed-in adult learner, or `?learnerId=` for a guardian-managed learner |
| `/[locale]/profile`                | Academic preference settings (`updateAcademicPreferences`)                                              |
| `/[locale]/parent`                 | Existing parent dashboard (extended with per-learner “Open dashboard”)                                  |
| `/[locale]/account`, `/onboarding` | Existing provisioning/onboarding (unchanged)                                                            |
| `/[locale]/preview/**`             | Public synthetic previews — unchanged, clearly demonstrations                                           |

All dashboard/profile routes live in the `(auth)` group and are wrapped in `<Suspense>`
(the learner selector reads `useSearchParams`).

## 2. Authorization flow

`getPersonalizedDashboard({learnerId?})` (`functions/src/modules/accounts/dashboard.ts`)
rechecks everything server-side on **every** call (mount, learner switch, window focus):

1. Authenticated + emulator-only backend guard.
2. Verified email → else `{status:"unverified"}`.
3. Provisioned, active `users` doc → else `not-provisioned` / `blocked-account`.
4. Adult: target must be own profile (`learnerId` mismatch → `forbidden`).
   Guardian: `learnerId` required (`learner-required`); link must exist for the caller's
   UID (`forbidden` otherwise); effective access must hold — active link + granted,
   unexpired consent + active profile — else `consent-required` with the derived status.
5. Onboarding must be `complete` → else `onboarding-incomplete`.
6. Returns only render fields: display name, grade/board/stream, languages, preferences,
   academic year, theme ID, curriculum availability, stored economy counters (zeroed until
   real activity exists), completion time.

Client guards are UX only: they redirect/announce states but expose no data, and stale
learner data is cleared on account/learner switch (state keyed by uid+learner, in-flight
requests cancelled). Withdrawal is detected on refetch (mount/focus/switch/save) — the
dashboard then drops the learner's data and shows the blocked state. **Limitations:** data
already viewed/copied before withdrawal cannot be recalled; production needs token
revocation + cache-purge requirements (see `PARENTAL_CONSENT.md` §5). No complete
revocation guarantee is claimed.

## 3. Personalization and themes

Theme comes from the existing resolver (`getThemeIdForGrade`, Classes 1–3 Little Explorers,
4–6 Young Explorers, 7–9 Knowledge Champions, 10–12 Future Achievers), mirrored server-side
in `academic-config.ts` (parity-tested). The dashboard reuses existing components/tokens:
theme palette class, `SubjectScene`/`SubjectCard`, `StatCard`, `Badge`, mascot. Grade-based
themes are presentation only — never eligibility or authorization. Switching grade in
`/profile` (with major-change confirmation) re-resolves the theme on the next dashboard load;
historical records are never silently reassigned.

## 4. Data honesty

- Subjects come from curriculum availability config: mathematics/science `available` only
  for CBSE 6–8; otherwise `planned` with an honest coming-later notice.
- XP/coins/level show the stored profile counters (0/0/1 for new profiles) labelled
  educational/no-cash-value. Progress and achievements render empty states — no fake
  lessons, scores, rankings, streaks or demo metrics are presented as real.
- No XP awarding, transactions, assessments, leaderboards, payments or content delivery.

## 5. Testing evidence (2026-12-11)

- Unit (89): server/client theme + availability parity, validation rules.
- Firebase integration (74 total; 6 new dashboard): unauthenticated, unverified,
  unprovisioned, incomplete-onboarding, adult ok (theme/subjects/zero economy), guardian
  pending→consent-required, granted→ok, cross-parent forbidden, withdrawn/expired denied.
- Browser drive (`scripts/dashboard-check.mjs`, 14/14): grades 2/5/8/11 themes live,
  profile major-change confirmation + theme follow-through, guardian dashboard,
  withdrawal-on-refetch blocking, mobile overflow 0. Screenshots:
  `docs/screenshots/phase4b5/`.
