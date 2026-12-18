# Rewards & Assessment Security Model (Phase 7)

## Trust boundaries

- **Server-authoritative everything:** identity (verified token → uid), learner resolution (provisioned/active/onboarded, guardian consent for managed learners), staging membership (cloud gate), academic eligibility (board/grade/stream via eligible curricula), entitlement (bonus assessments), grading (questionKeys read only in callables), XP/coins/badges (ledger transactions), redemption (balance checked in-transaction).
- **Deny-all hosted rules compatible:** all new collections are accessed only via Admin SDK callables (Next transport / emulator / future Functions); no client Firestore access is required or permitted. Queries are equality-only + bounded limits (no composite indexes needed for current shapes).
- **Answer-key isolation:** questionKeys are read only inside submit/manual-grade callables. Start/get attempt payloads contain sanitized statements/options only. Results expose correct answers/explanations only after submission and only when `resultsMode=full`; explanations stored in the attempt grading are never returned under `score_only`.
- **Revision pinning:** attempts snapshot question revision IDs + sanitized text at start; grading reads keys for those exact revisions. Later edits/new revisions cannot change a running attempt.
- **Idempotency:** xpEvents/coinTransactions/achievements/entitlements use deterministic IDs; submit is transaction-guarded (already-submitted returns stored grading); reward awards are separate deterministic events so re-submits award nothing twice.
- **Timer integrity:** deadline computed from server time at start (`expiresAtMs`); saves after deadline are rejected; late submits grade only pre-deadline saved answers and are flagged. Browser countdown is display-only.
- **Leaderboard privacy:** staging-only (existing backend gate), Classes 1–3 excluded, scoped to board+grade(+stream), bounded ≤200 scan/≤50 returned, display = anonymousName or first name only — no emails/UIDs/scores-per-test exposed. Participation never gates learning access.
- **Admin corrections:** there is deliberately **no** balance-edit callable. Any future correction must be a new audited, reasoned adjustment transaction (never a silent overwrite) — not implemented in Phase 7.
- **Self-review:** unchanged. Super Admins still cannot review/publish their own CMS revisions; assessment subjective grading requires reviewer/super-admin role (attempt owners cannot call it). The proposed audited self-publication override remains a separate owner decision (see PHASE_06_1_REPORT.md).
