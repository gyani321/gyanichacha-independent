# Stabilization Sprint Report — Phases 5B.1C + 5B.1D + 5B.1E (v0.11.0)

**Date:** 2026-12-12 · **Owner-approved combined sprint** · Emulator-only; no deploy/billing/commit.

## 1. Executive summary

All three phases are implemented and verified. Authentication/navigation is now systematic
(single resolver, role-aware account page, permission-filtered admin), every confirmed interaction
defect from the audit is fixed with retry/error states, EN/HI copy matches reality, and the test
infrastructure was hardened until the full Firebase suite passed **twice consecutively (94/94)**,
with all browser drives green. No security rules, callable authorization, or permission semantics
were weakened — `git diff` proves zero changes to rules/`functions/src`.

## 2. Completed phases

- **5B.1C** (`docs/PHASE_05B1C_REPORT.md`): centralized resolver, role-aware account page,
  permission-filtered admin nav/guards, staff loop fixes. F-03, F-04, F-05, F-10 resolved.
- **5B.1D** (`docs/PHASE_05B1D_REPORT.md`): F-01 refetch loop, F-08/F-11 error states, F-15 retries,
  F-09 copy, F-12 accessibility, F-14 version 0.11.0, F-13 documented (ADR-034).
- **5B.1E** (`docs/PHASE_05B1E_REPORT.md` + QA docs): timeout root-cause + hardening, two
  consecutive 94/94 runs, browser drives, persistence re-verification, security review.

## 3. Actual implementation changes

New: `src/lib/auth/resolve-home.ts`, `src/services/accounts/home-service.ts`,
`src/config/admin-navigation.ts`, `src/components/admin/latest-request-guard.ts`,
`tests/firebase/callable-helper.ts`, `tests/firebase/global-setup.ts`,
`tests/config/resolve-home.test.ts`, `tests/config/admin-loader.test.ts`.
Modified: login/register forms, account view/provisioning, admin shell/views, curriculum views,
parent dashboard, verify view, onboarding wizard, dashboard/profile, header/mobile nav,
messages EN/HI, `features.ts` comment, eligibility comment, 5 integration test files (shared
helper), `vitest.firebase.config.mts`, `auth-check.mjs`, `dashboard-check.mjs`, version manifests.
Unchanged: `firestore.rules`, `storage.rules`, `functions/src/**`, Firebase config, themes/brand.

## 4. Before → after journeys

| Journey                                    | Before                                              | After                                                                   |
| ------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------------------- |
| Super-admin login                          | → `/account` (learner copy), manual URL to `/admin` | Resolver → `/admin` overview automatically                              |
| Editor login                               | → `/account`, then `/admin` error page              | → `/admin/boards` (permitted workspace); nav hides Overview/Users/Audit |
| Student login (onboarding incomplete)      | → `/account` always                                 | → `/onboarding` resume automatically                                    |
| Student login (complete)                   | → `/account`                                        | → `/dashboard` (bounded 4s; slow emulator falls back to `/account` hub) |
| Parent login                               | → `/account`                                        | → `/parent`                                                             |
| Staff visiting `/onboarding` or `/profile` | Guardian-consent loop copy                          | Staff-specific blocked state → admin workspace                          |
| Admin overview mount                       | Callable refetched continuously (F-01)              | Exactly one load per mount; stale responses dropped                     |
| Parent dashboard backend failure           | Endless skeleton (F-08)                             | Error panel + Retry                                                     |
| Verify page auth error                     | Endless "redirecting" (F-11)                        | Error panel + Retry/Back to sign in                                     |
| Unauthenticated `/admin/*`                 | → `/login` (generic)                                | → localized `/admin/login`                                              |

## 5. Audit finding resolution matrix

| Finding                      | Status               | Evidence                                                |
| ---------------------------- | -------------------- | ------------------------------------------------------- |
| F-01 admin refetch loop      | Resolved (5B.1D)     | Stable loader + guard tests; admin drive overview loads |
| F-02 emulator state loss     | Resolved (5B.1B)     | Persistence drill re-verified in 5B.1E                  |
| F-03 role-blind routing      | Resolved (5B.1C)     | Resolver + unit matrix tests                            |
| F-04 editor/reviewer landing | Resolved (5B.1C)     | Nav filtering + landing redirect; unit tests            |
| F-05 admin guard dead ends   | Resolved (5B.1C)     | `/admin/login`, Retry/Sign-out panels                   |
| F-06 bootstrap ambiguity     | Resolved (5B.1B)     | `admin:doctor`                                          |
| F-07 Functions not built     | Resolved (5B.1B)     | Launcher builds first                                   |
| F-08 parent skeleton         | Resolved (5B.1D)     | loadFailed + Retry; parent drive 9/9                    |
| F-09 obsolete copy           | Resolved (5B.1D)     | EN/HI corrected; parity tests                           |
| F-10 staff consent loops     | Resolved (5B.1C)     | Staff detection in wizard/profile/dashboard             |
| F-11 verify redirecting      | Resolved (5B.1D)     | Error panel; auth drive 15/15                           |
| F-12 nav accessibility       | Resolved (5B.1D)     | Focus trap/Escape/labels; overflow 84/84                |
| F-13 rules role semantics    | Documented (ADR-034) | Callable-only model retained, rules unchanged           |
| F-14 version/count drift     | Resolved (5B.1D)     | 0.11.0 aligned; counts per-phase in PROGRESS            |
| F-15 admin retry states      | Resolved (5B.1D)     | Retry on overview/users/audit/curriculum                |
| F-16 config posture          | Unchanged (info)     | Demo lock + cloud-dev isolation intact                  |

## 6. Fixed buttons and navigation links

- Header/mobile: signed-in users get one correct Account entry (was two links both to `/account`
  mislabelled "Start learning").
- Account page: staff CTA to admin workspace; parent/student CTAs corrected per role; blocked and
  unavailable states gained working Retry/Sign-out paths.
- Admin shell: permission-filtered nav (no dead unauthorized links), `/admin/login` routing,
  denied-panel Retry/Sign out.
- Admin views + curriculum managers: Retry buttons after load errors.
- Parent dashboard: Retry on load failure. Verify page: Retry/Back to sign in.
- Login/Google flows: automatic correct destinations (bounded resolver).

## 7. Intentional future placeholders (not defects)

Admin nav: Chapters, Videos, Notes, Questions, Review, Import, Settings (badged, non-link).
Onboarding competitive programs (JEE/NEET/Foundation/Dropper) badged Coming soon. Lessons/
assessments/gamification/premium copy remains honestly planned. Footer accessibility/help/report
pending items unchanged.

## 8. Test-hardening changes and timing evidence

See `docs/PHASE_05B1E_REPORT.md` §E2. Headline: pre-hardening 92/94 (612s, first-hit latency
8–17s, load-failure cascades) → post-hardening **94/94 twice consecutively** (351s, 490s).
Changes: global setup readiness + 44-callable warm-up, shared bounded-retry transport helper,
measured per-test timeouts (120s where siblings already had them), hookTimeout 60s. No test was
skipped and no assertion weakened.

## 9. Exact automated test results

Lint PASS · Typecheck PASS · Unit **114/114** · Firebase **94/94 ×2 consecutive** · Build PASS.
(Full table in `docs/QA_TEST_RESULTS.md`.)

## 10. Browser scenarios executed

auth 15/15 · onboarding 4/4 · dashboard 14/14 · parent 9/9 · admin 8/8 · curriculum 7/7 ·
overflow 84/84. **NOT TESTED** as standalone drives: editor/reviewer browser login landings
(covered by unit resolver/nav tests + editor actions in the curriculum drive + integration
permission tests); interactive console Ctrl+C export (harness limitation, documented).

## 11. Remaining failures and limitations

- **First-hit callable cold-start latency (8–17s)** on this workstation — environment trait;
  mitigated in tests (warmer) and login UX (bounded resolver), not eliminated.
- **Full suite duration** ~6–8 min/run here.
- **Ctrl+C export-on-exit** unverifiable in automation; `firebase:backup` is the fallback.
- Screenshots regenerated by drives are modified tracked files (owner may keep or revert).

## 12. Security review results

No rule/callable/permission changes (`git diff` empty for `firestore.rules`, `storage.rules`,
`functions/src/**`). Navigation remains presentation-only; server rechecks everywhere (94
integration tests incl. permission boundaries, consent gates, forged-role rejection). No secrets
in diff; no live-project mutation; synthetic verification remains emulator-only.

## 13. Current application version

**0.11.0** (root + Functions manifests, CHANGELOG, healthCheck).

## 14. Exact startup commands

```bash
npm run firebase:emulators     # terminal 1: persistent suite (builds Functions, imports export)
npm run dev:local              # terminal 2: app at http://localhost:3001
npm run firebase:seed          # optional: synthetic demo data (idempotent)
npm run firebase:backup -- --label <milestone>   # snapshot before risky work
npm run admin:doctor -- --email admin@example.test
npm run test:firebase          # stop terminal 1 first (isolated suite)
```

## 15. Manual owner acceptance checklist

- [ ] Sign in as persisted super-admin (`drill.admin@example.test` or your own) → lands on `/admin`.
- [ ] Sign in as editor → lands on Boards; Overview/Users/Audit absent from nav.
- [ ] Returning student (complete) → `/dashboard`; incomplete → `/onboarding`.
- [ ] Parent → `/parent`; withdraw consent → learner dashboard blocks on refocus.
- [ ] Stop emulators with Ctrl+C in your terminal → "Export verified"; restart → same session works.
- [ ] `npm run firebase:doctor` + `npm run admin:doctor` both healthy.
- [ ] Spot-check EN/HI account/admin copy reflects implemented features.

## 16. Recommended Git commit message

```
feat: stabilization sprint 5B.1C-E — systematic auth/navigation, interaction fixes, test hardening (v0.11.0)
```

## 17. Readiness assessment for Phase 5B.1F

**Ready to propose, not started.** The sprint's acceptance criteria are met except the two
documented environment limitations (cold-start latency, Ctrl+C automation). Suggested 5B.1F scope
for owner approval: dedicated editor/reviewer browser drives, Functions warm-up strategy for
local dev UX, and the still-open F-16/production-readiness items. Do not begin 5B.1F or 5C without
explicit approval.
