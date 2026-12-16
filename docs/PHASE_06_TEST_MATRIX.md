# Phase 6 Test Matrix

Results recorded 2026-12-15 (emulator unless noted). PASS/FAIL/BLOCKED/NOT TESTED
are literal outcomes of commands run in this workspace.

| # | Area (spec §6N) | Method | Result |
| - | --------------- | ------ | ------ |
| 1 | New eligible student onboarding | onboarding-check drive + integration | PASS |
| 2 | Correct academic catalogue selection | onboarding drive (catalogue boards) + learning drive | PASS |
| 3 | All four dashboard themes | grade→theme mapping unit/parity tests; dashboard renders per grade (drive uses Class 7 theme; other grades covered by exhaustive unit mapping tests) | PASS (unit) / NOT TESTED (browser per-grade) |
| 4 | Correct subject filtering | learning integration (grade-8 student sees no grade-7 subject) | PASS |
| 5 | Board/class/stream restrictions | integration (cross-grade denial) + catalogue validation tests | PASS |
| 6 | Chapter/topic ordering | integration + drive (seeded order rendered) | PASS |
| 7 | Published content retrieval | integration (real publish → student reads blocks) | PASS |
| 8 | Draft/rejected denial | integration (draft invisible pre-publish) | PASS |
| 9 | Published revision isolation | integration (v2 draft doesn't leak; republish serves v2) | PASS |
| 10 | Unauthorized direct URL access | integration (other-grade + forged learnerId denied); workspace not-found state in UI | PASS |
| 11 | Written content rendering | drive (headings/paragraph/list blocks screenshot) | PASS |
| 12 | Safe external video handling | drive (youtube-nocookie embed + external link) | PASS |
| 13 | Spark Storage restrictions | code path: `requiresStorage` + unavailable state, no fabricated links (no cloud run) | PASS (code) / BLOCKED (live cloud) |
| 14 | Local Storage resource access | emulator signed-URL path implemented; drive uses external video + text (no uploaded asset exercised in browser) | NOT TESTED (browser) |
| 15 | Bookmark create/remove | integration + drive | PASS |
| 16 | Duplicate bookmark protection | integration (`created:false` on repeat) | PASS |
| 17 | Progress create/update | integration (opened→in_progress→completed) | PASS |
| 18 | Concurrent progress writes | transactional deterministic-id upserts (design); no dedicated concurrency test | NOT TESTED |
| 19 | Topic/chapter aggregation | unit (progress-model) + integration (topic states) | PASS |
| 20 | Continue Learning persistence | integration + drive (re-login dashboard) | PASS |
| 21 | Invalid learner ID rejection | integration (forged learnerId → permission-denied) | PASS |
| 22 | Cross-account isolation | integration (student B) | PASS |
| 23 | Unpublished denial | integration (post-unpublish not-found; bookmark unavailable) | PASS |
| 24 | Archived branch denial | server filters archived at every level; integration seeds non-archived (no archived-branch case asserted) | NOT TESTED |
| 25 | Staging expiry/revocation | 5J.4 tester integration (existing suite, unchanged gate) — not rerun in Phase 6 batch | NOT TESTED (this phase) |
| 26 | Suspended account denial | integration (suspended student denied) | PASS |
| 27 | Consent protections | provisioning/onboarding/dashboard integration (batch) + parent drive | PASS |
| 28 | Empty curriculum states | UI empty states (code) + drive overflow; empty-subjects browser state not captured | PASS (code) / NOT TESTED (browser capture) |
| 29 | Content-language preferences | server language filter implemented + unit-adjacent coverage via profile prefs in fixtures; no hi-only catalogue browser case | NOT TESTED |
| 30 | Mobile responsiveness | drive (390px overflow 0) + onboarding 320px | PASS |
| 31 | EN/HI localization | drive Hindi subjects; parity unit tests | PASS |
| 32 | Admin→student E2E publication (6K steps 1–23) | integration covers steps 4–9, 10–17, 18–23 via real callables; browser covers 10–17 with seeded fixture; steps 1–3 via existing CMS drives | PASS (split evidence) |

## Regression (6M, folded into Phase 6)

| Check | Result |
| ----- | ------ |
| Simplified registration + verification + auto-provisioning | PASS (auth drive 15/15) |
| Google auth handling | PASS (auth drive) |
| Contributor application + approval, intent across reloads | PASS (cms-check partial: approval via REST + studio landing) |
| Contributor studio video creation step | FAIL (drive timeout at “New content” — functions-emulator cold-load flake on `getContributorProfile`; pre-existing, unrelated surface; see report) |
| Super Admin access | PASS (drives + integration seeds) |
| Editor/reviewer permissions | PASS (learning lifecycle uses real reviewer approval; self-review still blocked by existing rules) |
| Curriculum/Content Studio | PASS (cms-check chapters step; 5J.4 evidence stands) |
| Parent compatibility + consent withdrawal | PASS (parent drive 10/10) |
| Synthetic guardian denied in cloud | PASS by code (route hard-deny + emulator-only gate, unchanged; no cloud run) |
| Staging grant/expiry/revoke | NOT TESTED this phase (5J.4 integration evidence stands) |

## Suites run

- Unit: **183/183** PASS · Lint PASS · Typecheck (root+functions) PASS
- Firebase targeted batch: see PHASE_06_REPORT.md for final counts
- Drives: learning 15/15 · auth 15/15 · onboarding 7/7 · parent 10/10 · cms partial (above)
- Production build: see PHASE_06_REPORT.md
